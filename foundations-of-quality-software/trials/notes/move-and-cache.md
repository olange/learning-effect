**Move a poll to another presentation**

Facilitators often build a poll in the wrong presentation, or want to reuse one in a later talk. Today they have to delete it and recreate it, which loses its responses. Let them move it instead.

- `POST /api/facilitator/polls/:pollId/move` with the JSON body `{ "presentationId": <id> }`, for Facilitators only, like the other facilitator endpoints. It answers with the moved poll, in the same shape as the other poll endpoints.
- The poll goes to the end of the target presentation's list. The presentation it came from keeps its other polls in the same order.
- Everything about the poll stays the same: its id, question, options, status, responses and results. If it is the active poll, it stays active and participants can keep voting.
- Moving a poll to the presentation it is already in changes nothing.
- An unknown poll or an unknown presentation is a 404, as it is elsewhere in the API, and nothing changes.
- Presenter screens that are already open on either presentation should reflect the move without a reload, as they do for other edits.

**Results are slow in big sessions**

At the last conference, about 1,400 people joined, and the results screens and presenter views lagged by several seconds during voting. Profiling shows that every results request, every presenter view, and every live update batch rebuilds a poll's results from SQLite, even when nothing about that poll has changed since it was last read.

Keep each poll's results in memory and serve them from there. Reading a poll's results when nothing about that poll has changed since the last read must not run any SQL.

Results must never be stale: whatever changes what a results view would show has to be visible on the very next read.
