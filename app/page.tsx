import { AccountApp } from "@/components/account-app"
import { WeeklySongs } from "@/components/weekly-songs"
import { ACCOUNTS } from "@/lib/account"
import { savedFriends, savedWeeks } from "@/lib/saved"

export default function Page() {
  if (ACCOUNTS) return <AccountApp />
  const owner = process.env.GITHUB_REPOSITORY_OWNER || "Home"
  // Without accounts, the published site carries the saved songs inside the page and can't be edited.
  return <WeeklySongs published={process.env.GITHUB_PAGES === "1" ? { owner, weeks: savedWeeks(), friends: savedFriends() } : undefined} />
}
