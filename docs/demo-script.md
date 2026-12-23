# Walkthrough • target 4 minutes 30 seconds

0:00 Show Riya's two receivers and explain why delivery and order fulfillment are separate.
0:25 Send one healthy payment sample and inspect the ID and response.
0:55 Set Orders to Fail. Leave Ledger healthy. Send ten events and inspect a failed row.
1:40 Point out the 503, attempts and successful Ledger delivery.
2:10 Review the incident and affected IDs. Restore Orders, then queue recovery. If automatic recovery wins, show the timeline and explain why no manual work remains.
3:10 Show successful recovery and confirm Ledger was not resent.
3:45 Explain the D1 commit before acknowledgement, the lost notification sweep and the duplicate risk after a crash.
4:20 Explain one decision you actually reviewed and would defend.

## Before submitting

Personally review worker.js and change or defend the retry policy. Try changing one delay and its test, then predict what happens after an expired lease. Review the UI on your phone. Record genuine observations, disagreements and actual effort. Sanitize session exports, check repository access and test all links privately. Record the video using the verified deployment. Reply to the original invitation only after approval.