# Performance base

A fixed BaseCraft base (about 1 million records in seven tables), a list of scenarios and their history: every slowness met so far, and the
everyday cases, replayed on demand to see at once what became slower.

```
npm run bench:perf                       # everything, compared with the last runs (8 to 10 minutes)
npm run bench:perf -- --only code        # one family, or one scenario
npm run bench:perf -- --split            # tables in a back-end, links in a front-end (another history)
npm run bench:perf -- --server sqlserver # 14 queries over linked server tables (or postgresql), another history too; see below
npm run bench:battery                    # the same, against the Access engine (DAO), without history
npm run bench:battery -- --also v0.9.6   # against an earlier version
```

Two files, in `samples/perf/` of the main checkout (never committed, `--out <folder>` for elsewhere):

- **`Performance.basecraft`**: the measured data. Every scenario is a saved query named by its id, two reports, and the table `Scenarios` says where
  each one comes from. It is made again at each run: do not keep work in it.
- **`Performance-history.basecraft`**: the results. Open `1 Slower in the last run`, `2 Last run, slowest first`, `3 Every scenario over the runs`,
  `4 Total by run`. Delete the file to start again.

## Reading the result

A query has four measures in ms: `first` (its first 100 rows), `count`, `middle` and `last` (100 rows there). An operation has one: `time`.

A measure is **slower** when it takes more than 1.5 times, and 20 ms more than, the median of the last 5 runs of the same PC, mode and data. A query that
looks slower is measured again first; an operation is not (it has changed its copy). The command then ends with exit code 1.

`pc-speed` is a fixed work outside BaseCraft. When it is slower than usual the PC was busy, the command says so, and the run proves little.

A slowness that stays for three runs becomes the reference: look at `3 Every scenario over the runs` before a release.

## Adding a scenario

- A query: one line of `queries.json` (`id`, `family`, `origin`, `sql`). To change one, give it another id: its history would mix two things.
- An operation: one entry of `operations.ts`.
- Data: `data.ts`, at the end of the generator, so that the tables before keep their rows. Changed row counts start a new history.

## On a server

`--server` fills a database of its own on the test server of the live tests, and drops it afterwards. With Docker:

```
docker run -d --rm --name bc-perf -e ACCEPT_EULA=Y -e "MSSQL_SA_PASSWORD=<password>" -p 127.0.0.1:14339:1433 mcr.microsoft.com/mssql/server:2022-latest
BASECRAFT_MSSQL_TEST_URL="mssql://sa:<password>@127.0.0.1:14339/master" npm run bench:perf -- --server sqlserver
docker stop bc-perf
```

PostgreSQL: `BASECRAFT_PG_TEST_URL`, `--server postgresql`. A run stopped by hand leaves its `bctest_...` database.

## Not measured here

The windows themselves (drawing, scrolling by hand), a slow network to a server, files of several GB (`scripts/big-table.mjs`), and
a colleague's saves during an export (`export-sort-lock.test.ts`).
