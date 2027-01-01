import { WeeklySongs } from "@/components/weekly-songs"
import { savedFriends, savedWeeks } from "@/lib/saved"

export default function Page() {
  // The published site carries the saved songs inside the page and can't be edited.
  const published =
    process.env.GITHUB_PAGES === "1"
      ? { owner: process.env.GITHUB_REPOSITORY_OWNER || "Home", weeks: savedWeeks(), friends: savedFriends() }
      : undefined
  return <WeeklySongs published={published} />
}
