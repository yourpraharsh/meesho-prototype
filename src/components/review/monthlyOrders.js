/**
 * Monthly order goal (retained only): progress on this month's card and the reward it unlocks.
 * Reward arm from ?reward=cash (kept for the session); default is the non-cash reward.
 */
import { getRetainedProfile, isRetainedUser } from '../../utils/retained'

const REWARD_ARM_KEY = 'meesho-reward-arm'

const REWARD_TEXT = {
  days: 'Your next parcel waits up to 5 days after delivery',
  cash: '₹30 off your next order',
}

/** 'cash' from ?reward=cash, any other ?reward= resets to 'days'; else the stored arm. */
export function getRewardArm() {
  try {
    const asked = new URLSearchParams(window.location.search).get('reward')
    if (asked) {
      const arm = asked === 'cash' ? 'cash' : 'days'
      window.sessionStorage.setItem(REWARD_ARM_KEY, arm)
      return arm
    }
    return window.sessionStorage.getItem(REWARD_ARM_KEY) === 'cash' ? 'cash' : 'days'
  } catch {
    return 'days'
  }
}

/* read once at load: ?reward= is gone from the URL after the first navigation */
getRewardArm()

/**
 * { done, goal, left, unlocked, daysLeft, reward } for a retained shopper, else null.
 * done counts the welcome stamp (the card's first slot) and is capped at the goal.
 */
export function getMonthlyOrders() {
  if (!isRetainedUser()) return null
  const { ordersThisMonth, monthlyGoal, monthDaysLeft } = getRetainedProfile()
  const done = Math.min(ordersThisMonth, monthlyGoal)
  return {
    done,
    goal: monthlyGoal,
    left: monthlyGoal - done,
    unlocked: done >= monthlyGoal,
    daysLeft: monthDaysLeft,
    reward: REWARD_TEXT[getRewardArm()],
  }
}

/** "3 of 4 orders this month · 1 more unlocks your reward" / "… · Reward unlocked!" */
export function monthlyOrdersLine({ done, goal, left, unlocked }) {
  const tail = unlocked ? 'Reward unlocked!' : `${left} more ${left === 1 ? 'unlocks' : 'unlock'} your reward`
  return `${done} of ${goal} orders this month · ${tail}`
}

/** "28 days left" / "1 day left" / "Last day" */
export function daysLeftLabel(daysLeft) {
  if (daysLeft <= 0) return 'Last day'
  return `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`
}
