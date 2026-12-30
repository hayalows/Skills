# Choosing how to run Agora 1.1.0

If a file import drops the leading zero in a customer ID, I would start with the ordinary serial runner. Give it a test that fails on `001` before the fix. The worker can repair the importer and a fresh reviewer can check the result against the same test. Nothing about that job needs two workers at the same time.

From the root of a trusted checkout, `node agora/scripts/agora.mjs --version` tells you which copy you are using. The [setup and importer example](README.md) shows how to name the output file, protect the test and set a session limit. With the CLI installed, `agora init` writes the plan without starting a model. Read the plan before you run `agora start`. After an interruption, check `agora status` in the original project before you resume. Read `agora report` for the verdict. A changed file is useful progress, but you still need the checks and the review before you call it done.

## When two branches can work at once

Version 1.1.0 keeps the serial runner as the default on Node 20 or newer. Its optional native mode is experimental and needs Node 24 or newer. Use it for a public, repeatable task with independent branches and a host that can launch fresh agents. The host supplies the agents. The local helper records which work was authorised and what actually came back. Installing the helper does not start a server or turn on parallel execution.

For a first look, run `agora native help`. Then read the [owner instructions](scripts/native-owner/README.md) before creating a work directory or authorising any sessions. On Windows, check the private local NTFS directory and permissions before launching a role. If an agent may already have acted and its outcome is unknown, hold the run and inspect the original rather than dispatching the same work again.

## What was actually tested

In the Linux CANAL-6 trial, the host showed two independent agents running before either had finished. The run used six distinct sessions in all. A local stop and resume retained two reviewed results; the final combined result passed all 18 checks with three reviewed receipts. The host observation establishes that the sessions overlapped. It does not measure a speed gain or show that two models were computing at the same instant.

The Windows installation and local recovery checks passed. Of the two live Ember trials, one completed with the branches running in sequence. The other stopped when overlap could not be established. If you need proof of live parallel work on Windows, that question remains open.

See the [release record](RELEASE-1.1.0.md) for the exact tested builds and the shipping archive checksum. This is a source release; there was no npm registry publication.
