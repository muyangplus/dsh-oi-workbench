# Feedback and contributing

This page explains how to report bugs, suggest features, and contribute changes to AlgoHone. You can write in Chinese or English.

## Reporting a bug

1. Update to the [latest version](installation.md#updating) and check that the problem is still there.
2. Read the [FAQ](faq.md) and search the [issue list](https://github.com/muyangplus/algohone/issues?q=is%3Aissue) for the error message. If the problem has already been reported, add your details there.
3. [Open an issue](https://github.com/muyangplus/algohone/issues/new/choose), choose "Bug report (提交 bug)", and fill in the form. Report one problem per issue.

The following information helps the most in finding the cause:

| Information | How to get it |
|---|---|
| AlgoHone version | Run `algohone --version`, or see the Updates (更新) tab of the panel |
| Your environment | Run `algohone doctor` and copy all of the output, or click Start check (开始体检) on the Environments (环境) tab of the panel |
| How you use it | Which agent, or the standalone panel or the command line, and its version |
| Steps to reproduce | Where you started, which commands you ran or what you clicked, what you expected, and what happened instead |
| The exact error message | Copy the text instead of attaching only a screenshot. Add a screenshot when the interface looks wrong |
| A minimal example | If a problem directory is involved, attach a `spec.json` and files that reproduce it. Reproducing it with the example problem is even better |
| Name and version of the judge | Needed only when packaging, importing, or publishing fails |

If the `algohone` command is not installed, use `npx @muyangplus/algohone` in its place.

### Remove private information first

Issues are public and anyone can read them. Check your text, screenshots, and attachments, and remove:

- passwords, tokens, cookies, and any judge addresses or accounts that you do not want to publish;
- your user name in local paths;
- statements, data, and solutions that are not public yet. You can use an example problem with the same structure instead.

If you have already posted a credential, change or revoke it on the website it belongs to right away. Deleting the text from the issue is not enough, because the edit history still shows it.

## Reporting a security problem

Examples are leaked credentials, or a problem package that runs commands as soon as it is opened. Do not open an issue.
[Report it privately](https://github.com/muyangplus/algohone/security/advisories/new) on GitHub instead, which requires signing in. Until it is published, only you and the maintainer can see the report.

Include the affected version, the steps to reproduce, and the possible impact. Do not include credentials that still work here either.

## Suggesting a feature

When you [open an issue](https://github.com/muyangplus/algohone/issues/new/choose), choose "Feature request (功能建议)" and describe what you want to do and where you are stuck now.
To request support for another judge, include a description of its package format or its API documentation.

## Contributing changes

For typos and small fixes, open a pull request directly. For new features, changes to existing behavior, or larger changes, open an issue first and agree on the direction before you start.

### What you can change

| Location | Contents | Can you open a pull request? |
|---|---|---|
| `docs/` | User documentation | Yes. Chinese is the primary version. If you know only one of the two languages, change that one and say so in the pull request |
| `skills/algohone/` | Authoring standards, topics, templates, reference problems, and the judging, packaging, and publishing scripts | Yes. `SKILL.md` and `specs/` change how agents behave, so explain why |
| `src/` | Source of the command, the MCP server, and the panel | Yes. Run `npm run build:all` afterwards and commit the changes in `lib/` too |
| `scripts/`, `tools/` | Build, check, and test scripts | Yes |
| `lib/` | Build output of `src/` | Do not edit it directly. Change `src/` instead |

The maintainer sets version numbers at release time, so please do not change them. For the source layout, see the [development guide](../../DEVELOPMENT.md) (in Chinese).

### Steps

1. Fork the repository and create a branch from `dev`. `main` holds only released content.
2. Make your changes. Python scripts use only the standard library and must run on Python 3.10.
3. Run the checks in the repository root. They need Python and g++:

   ```bash
   python tools/ci_quality.py
   python tools/test_oj_packages.py
   python tools/test_import.py
   ```

   If you changed only documentation, the first command is enough. If you changed `src/`, also run `npm install --no-package-lock` and `npm run check`, which need Node.js 22.18 or later.

4. Open a pull request against `dev`. Describe what you changed, why, how you tested it, and what you did not test.

New problems, statements, and code must be your own work, or have a license that allows their use in this project, with the source stated. Do not submit statements or data copied from an online judge.

### What happens to your pull request

1. Once the automated checks pass, the maintainer reviews and discusses the change in the pull request.
2. An accepted pull request is merged into `dev` directly, and the commit history keeps you as the author.
3. The change ships in the next version, and the changelog mentions your GitHub user name.

## License

Contributions are released under the project's [Apache License 2.0](../../LICENSE).
