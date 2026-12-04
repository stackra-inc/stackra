---
"@stackra/gen": patch
---

Gen deletes only what it wrote (plan item V2). In a member of an existing app, a leftover file in `stackra-encore/` is
deleted only when its header carries gen's notice; any other file there is kept and named in the new warning
`generated_folder_authored_file`. A member-root `encore.app` is deleted only when its shape is the one gen writes.
The service runtime's local identity folder (`.encore/`) is never touched, so its local id and dev database survive
every gen run.
