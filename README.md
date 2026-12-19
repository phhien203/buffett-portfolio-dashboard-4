# Berkshire Hathaway portfolio explorer

Select a quarter to explore the original public Form 13F report. Values are in
U.S. dollars at quarter end. Click an industry on the D3 chart to see its
companies; click again to return.

The server reads the public Berkshire filing index and holdings from 13f.info.
To prefer EDGAR directly, set `SEC_USER_AGENT` in `apps/web/.env.local` to a
descriptive application name and your contact email. If EDGAR is unavailable,
the server tries 13f.info; its available history may be shorter. The source link
under the chart identifies the report used. No market-data API key is needed.

## Development

- Check everything is ready:

```bash
vp run ready
```

- Run the tests:

```bash
vp run -r test
```

- Build the monorepo:

```bash
vp run -r build
```

- Run the development server:

```bash
vp run dev
```
