**Results are slow in big sessions**

At the last conference, about 1,400 people joined, and the results screens and presenter views lagged by several seconds during voting. Profiling shows that every results request, every presenter view, and every live update batch rebuilds a poll's results from SQLite, even when nothing about that poll has changed since it was last read.

Keep each poll's results in memory and serve them from there. Reading a poll's results when nothing about that poll has changed since the last read must not run any SQL.

Results must never be stale: whatever changes what a results view would show has to be visible on the very next read.
