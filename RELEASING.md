# Releasing DirigeraTizenJS

Maintainer instructions for versioning and publishing builds. For downloads, signing and installation, see the [installation guide](docs/install.md); for building yourself, the [developer guide](docs/development.md#build-it-yourself).

The version command updates `package.json`, both project-version entries in `package-lock.json`, and the widget version in `config.xml` together. It accepts `patch`, `minor`, `major` or an explicit version. `npm run version:check` validates the current values.

The command requires a strictly higher numeric version, checks Tizen's limits (major/minor up to 255, patch up to 65535), and rejects existing version drift. It changes files only: it does not commit, tag or push. Regular builds also reject mismatched project versions.

The **Versioned release** workflow runs when a tag beginning with `v` is pushed. Supported tags are `vX.Y.Z` for stable releases and `vX.Y.Z-beta` or `vX.Y.Z-beta.N` for prereleases. The numeric part must match all project version fields. Tizen's package version stays numeric; each changed distributed build needs a higher numeric version, even if it is another beta. Changing only the beta suffix does not give the TV a new package version.

The initial beta uses package version `0.4.0` and tag `v0.4.0-beta`; its notes are in [CHANGELOG.md](CHANGELOG.md#040-beta). For a subsequent beta, choose an unused higher numeric version, for example:

```sh
npm run version:bump -- 0.4.1
npm run version:check
git add package.json package-lock.json config.xml
git commit -m "Prepare 0.4.1 beta"
git tag -a v0.4.1-beta -m "0.4.1 beta"
git push origin main
git push origin v0.4.1-beta
```

For each later beta, increase the numeric version again, such as `0.4.2` with tag `v0.4.2-beta`. For stable, follow the same sequence with a higher version such as `0.5.0` and tag `v0.5.0`.

For each tag, the workflow:

1. Validates the tag against the npm and Tizen metadata.
2. Runs the full tests, including the WGT build and license checks.
3. Checks the embedded WGT version and prepares an unchanged copy of the tested bytes with a versioned filename and SHA-256 checksum.
4. Transfers those files to a separate publishing job, which verifies the checksum and creates a GitHub release with generated release notes. Beta tags are marked as prereleases and are not marked Latest.

For `v0.4.0-beta`, the release assets are `DirigeraJS-v0.4.0-beta-unsigned.wgt` and `DirigeraJS-v0.4.0-beta-unsigned.wgt.sha256`. Download them from the repository's **Releases** page and verify the checksum before signing. Packages remain unsigned. Published releases are not overwritten by rerunning the workflow; use a new version/tag for changed packages.

To check or prepare assets locally without publishing, after updating the version:

```sh
npm run release:check -- v0.4.0-beta
npm run build
npm run release:prepare -- v0.4.0-beta
```

The prepared files appear in `build/release/`. The preparation step rejects stale or signed packages and missing license notices. Only the publishing job receives `contents: write`; it uses GitHub's workflow token and needs no personal access token or TV signing certificate.

## Updating dependencies

npm 11 blocks dependency install scripts by default and runs one only when `package.json` allows it under `allowScripts`. esbuild's `postinstall` script checks that the esbuild binary for the build machine is in place (and fetches it if its platform package was skipped), so it is allowed there. The entry is pinned to an exact version (`"esbuild@0.28.2": true`). After upgrading esbuild, approve the new version in the same commit:

```sh
npm install --save-dev esbuild@<version>
npm install-scripts approve esbuild   # rewrites the pinned entry to the installed version
npm install-scripts ls                # should list nothing left to review
```

Otherwise `npm install` and `npm ci` (locally and in both workflows) quietly skip esbuild's script and list it as skipped at the end. Builds usually still work through esbuild's platform package, but the binary check no longer runs. No other dependency needs an install script.

After any dependency update, run `npm test` (it rebuilds the WGT and checks the license notices). When Preact is updated, also compare its `LICENSE` with `licenses/preact.txt`: the build refuses to package if they differ.
