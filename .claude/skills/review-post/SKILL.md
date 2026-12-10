---
name: review-post
description: Proofread new or changed journal posts for spelling, typos and grammar slips, and suggest tags, without changing the author's voice. Use when the user asks to review, proofread, spell-check or tag a post.
argument-hint: "[post slug or path]"
context: fork
agent: post-reviewer
---

Review this post: $ARGUMENTS

If no post is named above, review every post that is new or changed on this branch.
Follow your instructions, then return the report.
