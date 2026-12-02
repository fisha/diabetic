# Writing to Jira (PM-764)

Guy, 2 Dec 2026: anything written to Jira through the Atlassian MCP connector is shown as "Claude with Guy Fisher".
Jira adds that label itself and it cannot be turned off. Issues, comments and edits must show only the user's own
name, so every agent **write** to Jira goes through `scripts/jira/stedio-jira`, which calls the Jira REST API with a
regular user's API token.

## Rule for every thread

- **Writes** (create an issue, comment, edit a field or label, transition, link): `scripts/jira/stedio-jira` only.
- **Reads** (get, search, list comments): the connector is fine, or the script's `get` / `search`.
- If the credentials are missing, the script stops with exit code 2. Do **not** fall back to the connector for the
  write: tell Guy the token is missing (steps below) and keep the text ready to post.
- Confluence and JSM (SUP) are not covered yet; the support desk keeps its own agent token on Fly
  (`STEADY_JIRA_EMAIL` / `STEADY_JIRA_API_TOKEN`), which is a different account and is never used here.

## Credentials (Guy sets them; never in chat)

`STEADY_JIRA_PM_EMAIL` (the Atlassian account's email) and `STEADY_JIRA_PM_TOKEN` (a classic API token of that
account).

1. Open https://id.atlassian.com/manage-profile/security/api-tokens and choose **Create API token** (not "with
   scopes"). Name it "Stedio agents"; pick the longest expiry.
2. Cloud sessions: Project settings > Environment > the gear beside the environment > Environment variables, add
   `STEADY_JIRA_PM_EMAIL=...` and `STEADY_JIRA_PM_TOKEN=...`. New sessions pick them up. (Untested: a Network secret for
   `stedio.atlassian.net` should also work, because the script then sends no credentials itself.)
3. Mac (Remote Control thread): put the same two lines in `~/.config/stedio/jira.env`, then `chmod 600` it.
4. Check: `scripts/jira/stedio-jira whoami` prints the account's display name.

## Usage

```
scripts/jira/stedio-jira create --summary "..." --body-file notes.md [--label needs-lawyer] [--parent PM-535]
scripts/jira/stedio-jira comment PM-12 --body "Merged in api#300."
scripts/jira/stedio-jira edit PM-12 --add-label needs-lawyer
scripts/jira/stedio-jira transition PM-12 Done
scripts/jira/stedio-jira search 'project = PM AND status = "To Do"' --fields summary,status
scripts/jira/stedio-jira user Itay        # accountId for --mention / --assignee
```

Text is Markdown and is converted to Jira wiki markup (`--wiki` sends it as is). `--mention <accountId>` puts an
@-mention at the top. Full help: `scripts/jira/stedio-jira --help`.
