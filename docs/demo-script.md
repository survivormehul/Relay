# Relay demo · target 4 minutes 30 seconds

| Time | What to show |
| --- | --- |
| 0:00 | A payment arrives while the Orders app is unavailable. State what Relay can establish: delivery status for each app. |
| 0:20 | In Playground leave Ledger healthy, set Orders to Fail and send one fictional payment or a batch of ten. |
| 0:50 | Open the event. Show the incoming payload, Orders' 503 and Ledger's success side by side by reading the attempt timeline. |
| 1:30 | Go to Overview. Show the Orders recovery group, affected count and oldest affected event. Explain why this gives Riya a starting point during an outage. |
| 2:10 | Restore Orders. Review the affected IDs and queue recovery. Show the eligible count and then the successful Orders attempt. If an automatic retry wins, show it in history. |
| 3:00 | Verify Ledger still has one successful attempt for the same event. Explain how separate delivery jobs and queues avoid blocking the healthy app. |
| 3:40 | Explain your own implementation decision, including what survives a crash after acknowledgement or after a receiver processed a request. |
| 4:20 | Close on the recovered event and the limitation you would address first. |

For a predictable manual replay, leave a batch failing during rehearsal until retries exhaust, then record the recovery segment using that same batch. The local emulator observed exhaustion after about three minutes. A clearly labeled cut over the waiting period keeps the final video below five minutes. Only show real app state. Use fictional data and keep the reviewer key out of the recording.

Record after hosted verification. For the reviewer handoff, share the live URL, separate demo access, GitHub repo and video. Open the links in a private window first.