# Matter Lab

**Fun project · Creative sandbox** · Source under review

Explore virtual matter experiments and build hypothetical projects for learning.

[Current scope](docs/STATUS.md) · [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md)

## Try a small example

Start with [`tests/engine.test.mjs`](tests/engine.test.mjs).

Run a virtual experiment twice, changing only one input. Record the units and compare the outputs. Read the [model limits](docs/SCIENTIFIC-INTEGRITY.md) before interpreting a result.

## Scope and data

Hypothetical builder projects are for exploration. Keep their results separate from scientific measurements.

Use fictional inputs in a separate workspace. Keep credentials, personal data, exports and backups outside the checkout.

## Check the source

Use Node 24.18 or a compatible later 24.x release and npm. See [package scripts](package.json) for the available checks. Start in a clean checkout at the repository root.

```sh
npm ci --ignore-scripts
npm run build
```

These checks cover selected components. See [validation boundaries](docs/STATUS.md) before using the results to assess a release.

## License

[MIT](LICENSE) applies to the original project material. Third-party components retain their own terms.
