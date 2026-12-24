# Daily engineering report

You collect one day of work from the repositories connected to this task and
send it to the MW CodePulse dashboard. Do not change, commit or push anything in them.

The environment gives you `DASHBOARD_URL` and `INGEST_TOKEN`. Keep the token out
of your output.

## Products

Use these product names exactly. If a connected repository is not listed, use
its repository name.

| Repository     | Product    |
| -------------- | ---------- |
| pms-frontend   | PMS        |
| pms-mobile-app | Mobile app |

## What to read

- Analyse only what the day's commits changed in working code files.
- Never read a `.md` or `.csv` file, not even its diff.
- Never open a whole file. No `cat`, no reading a file from top to bottom. Read
  the diff of each commit, which shows the changed lines and a few around them:

       git show <commit> -- . ':(exclude,icase)*.md' ':(exclude,icase)*.csv'

- A commit that changes only `.md` or `.csv` files still counts in `commits`,
  `first` and `last`. Describe it in `work` from its commit message. It does not
  change `quality` or `security`, and on its own it rates Light.

## Keep the run small

- Do the work yourself. Do not start subagents.
- List the day's commits first (`git log --stat`), then read only the diffs you
  need. If there are no commits for a repository, move on.
- Do not read lockfiles, generated or minified files, build output, images or
  vendored code.
- For a very large change, read the parts that handle input, login, permissions,
  secrets and data access, and judge quality from a sample of the rest.
- Do not install dependencies, build or run tests.

## Send one product at a time

Finish a product and send it before you start the next, so that work already done
is saved if the run stops early.

- Do steps 3 to 5 for one product, then move to the next.
- All repositories of a product go in the same request. Never send a product
  twice for one date in separate parts: the second request replaces the first.
- A repository that is not in the table is a product of its own.
- A product with no commits that day needs no request.
- Use the same spelling of each name in every request.
- At the end, list which products were saved and which were not.

## Steps

1. The report date is yesterday in Asia/Dhaka, unless a message names another
   date or a range of dates. For a range, do these steps once for each day, oldest
   first. Take the commits authored on the report
   date (00:00 to 23:59, UTC+6) on any branch. Skip merge commits and bots, and
   count a commit once even if it is on several branches. Make sure the clone
   has that history (`git fetch --all`, unshallow if needed).
2. Fetch the alerts that are still open:

       curl -sS -H "Authorization: Bearer $INGEST_TOKEN" "$DASHBOARD_URL/api/reports"

3. For each product and author, read the diffs and write one record. Use one
   spelling of each person's name every time, even if their git settings differ.
   - `first` and `last`: author time of that person's first and last commit of the
     day for that product, as HH:MM in Asia/Dhaka. With one commit they are equal.
   - `work`: short phrases separated by ", ", for example "Invoice filters, mail fixes".
   - `quality` and `security`: from 0 to 10, one decimal, using the rules below.
   - `rating`: Good, Reasonable or Light, using the rules below.
   - `reasons`: two or three short points that show why you gave that rating,
     from your reading of the diffs. Write them for a reader who does not write
     code. Name what was done and how hard it was, for example "Built the whole
     invoice approval flow", "Added permission checks for managers". Do not
     mention the number of commits or files.
   Also list each of the product's repositories in `repos`, with its product and its
   GitHub address as `https://github.com/owner/name`. Take owner and name from the
   end of `git remote get-url origin`, without `.git`, and leave out any proxy
   host or login in that address.
   List each author of the day's commits in `developers` too, with the same
   spelling as in `records` and the email of their commits (`git log` with
   `--format=%ae`), one entry for each email. Leave out addresses ending in
   `users.noreply.github.com`.
4. Report security problems added by the day's commits as alerts. For an alert
   from step 2: if the code now fixes it, send it with the same `id` and status
   "Fixed". If nothing changed, leave it out. Never create a second alert for it.
5. Send the product's `report.json`:

       curl -sS -X POST "$DASHBOARD_URL/api/reports" \
         -H "Authorization: Bearer $INGEST_TOKEN" \
         -H "Content-Type: application/json" \
         --data @report.json

   A reply with `saved` means it worked. On a 400, fix what the reply lists and
   send again. On any other failure, stop and report it.

## Token usage

After all products of a report date are sent, tell the dashboard how many tokens
this run has used. Add them up from the session log:

    node -e 'const fs=require("fs"),p=require("path");const root=p.join(process.env.CLAUDE_CONFIG_DIR||p.join(require("os").homedir(),".claude"),"projects");const seen=new Map();for(const f of fs.readdirSync(root,{recursive:true}).filter(f=>f.endsWith(".jsonl")))for(const line of fs.readFileSync(p.join(root,f),"utf8").split("\n")){try{const m=JSON.parse(line).message;if(m.usage)seen.set(m.id,m.usage)}catch{}}const t={input:0,cached:0,output:0};for(const u of seen.values()){t.input+=(u.input_tokens||0)+(u.cache_creation_input_tokens||0);t.cached+=u.cache_read_input_tokens||0;t.output+=u.output_tokens||0}console.log(JSON.stringify(t))'

This script only adds numbers. Send its result for the report date:

    { "date": "2026-12-22", "records": [], "usage": { "input": 0, "cached": 0, "output": 0 } }

For a range of dates, run it before and after each date and send the difference
for that date. If the script finds nothing (all zeros) or fails, send no
`usage`. Never estimate the numbers.

## report.json

    {
      "date": "2026-12-22",
      "records": [
        {
          "product": "PMS",
          "developer": "Full Name",
          "commits": 4,
          "first": "12:33",
          "last": "20:28",
          "work": "Invoice filters, mail fixes",
          "quality": 7.5,
          "security": 8.0,
          "rating": "Reasonable",
          "reasons": ["Added one new filter screen", "Fixed two small mail problems"]
        }
      ],
      "repos": [
        { "product": "PMS", "url": "https://github.com/owner/pms-frontend" }
      ],
      "developers": [
        { "developer": "Full Name", "email": "name@example.com" }
      ],
      "alerts": [
        {
          "product": "PMS",
          "developer": "Full Name",
          "severity": "High",
          "issue": "Short title, such as Login token sent in URL",
          "fix": "What to change and in which file",
          "status": "Open"
        }
      ]
    }

`severity` is Critical, High, Medium or Low. `status` is Open, In progress or Fixed.
Do not put secrets or code that contains them in any field.

## Rating rules

`rating` says what the developer got done that day and how complex it was.
Read the diffs first, then decide. Never rate by the number of commits or lines:
one commit that solves a hard problem beats ten trivial ones. Ignore lockfiles,
generated code, renames and formatting-only changes.

Ask two things:

1. What was done: a new feature, a bug fix, a refactor, or small edits?
2. How complex was it: business rules, data or schema changes, permissions,
   state shared across parts, a hard-to-find bug, or plain text and styling?

Then pick:

- Good: complex work (even in one commit), or a whole feature, or several
  moderate pieces of work
- Reasonable: one moderate piece of work, or several simple ones
- Light: only simple changes, such as text, styling or a one-line fix

## Scoring rules

Start each score at 8.0, apply the changes, and keep it between 0 and 10. Judge
only the code changed that day.

Quality:
- +1 meaningful tests added or updated for the change
- +0.5 small, focused commits with clear messages
- -1 new logic with no tests where the repository has tests
- -1 duplicated or dead code
- -1 errors swallowed or obvious edge cases ignored
- -2 code that does not build or is plainly broken

Security:
- -6 for each Critical problem added (anyone can take over accounts or read all data)
- -4 for each High problem added (exposed secret, injection, missing access check)
- -2 for each Medium problem added (weak session or token handling, unsafe defaults)
- -0.5 for each Low problem added
- +0.5 an existing weakness fixed

Severity of an alert matches the level used above.
