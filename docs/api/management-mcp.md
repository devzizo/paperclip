---
title: Control MCP
summary: Let an AI agent review and run Paperclip with a token
---

The control MCP lets an AI agent, such as Claude Code or Codex, review and run one organization: tasks, inbox, chats, runs, activity, costs, budgets, approvals and agent settings.

Set it up in **Settings > Control MCP** (`/{prefix}/company/settings/mcp`). The page has the address, the tokens, commands to copy and instructions for the agent.

## Address

The default address is `https://<your Paperclip>/mng/mcp`. An owner or admin can change the path. It has one to three parts before `/mcp`, in lowercase letters, numbers and dashes. The old address stops working at once.

## Tokens

Each token belongs to the person who created it and to one organization. It can never do more than that person can do there, and it never carries instance administration. It stops when the person leaves the organization.

| Access | What it adds |
| --- | --- |
| `read` | Review everything |
| `work` | Create and edit tasks, reply to tasks and chats, answer questions, update the inbox |
| `manage` | Change agents, set budgets, stop runs, decide approvals |

Paperclip shows a token once and stores only its hash. A control token works only at this address, not in the REST API. No tool deletes a task, deletes an agent or terminates an agent.

Token changes and every tool call that can change something are recorded in the activity log.

## Connect

Claude Code:

```sh
claude mcp add --transport http --scope user paperclip https://paperclip.example/mng/mcp \
  --header "Authorization: Bearer $PAPERCLIP_MCP_TOKEN"
```

Codex, in `~/.codex/config.toml`:

```toml
[mcp_servers.paperclip]
url = "https://paperclip.example/mng/mcp"
bearer_token_env_var = "PAPERCLIP_MCP_TOKEN"
```

Claude on the web signs in with OAuth and does not take a token. Use **Assistant Connection (MCP)** in Apps for it.

## Settings API

These routes accept a signed-in person only, not API keys.

| Route | Purpose |
| --- | --- |
| `GET /api/companies/{companyId}/management-mcp` | Address, tokens and tools |
| `PATCH /api/companies/{companyId}/management-mcp` | Change the path (owner or admin) |
| `POST /api/companies/{companyId}/management-mcp/tokens` | Create a token |
| `PATCH /api/companies/{companyId}/management-mcp/tokens/{tokenId}` | Change its name or access |
| `POST /api/companies/{companyId}/management-mcp/tokens/{tokenId}/rotate` | Replace its value |
| `DELETE /api/companies/{companyId}/management-mcp/tokens/{tokenId}` | Delete it |
