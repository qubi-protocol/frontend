# qubi Public Proof Lab

The Next.js App Router site has three pages. Home introduces the research. Demo follows a settlement export through an interactive delivery mission, runs the live SDK fixture, and compares archived proof evidence. Developers starts with an encryption chooser and generates integration notes. The application uses TypeScript, Tailwind CSS, and shadcn/ui.

The React mission uses Motion for React (formerly Framer Motion) for stage transitions and WebGPU for the flight scene. Browsers without WebGPU use a lightweight fallback. The artwork illustrates the journey. The Next.js API runs the npm-installed SDK and returns the live cryptographic checks. [Motion](https://motion.dev/docs/react) · [WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API)

The integration planner adapts to its own container width and uses a shared Motion indicator when switching between the current setup and qubi. The accelerator stops rendering outside the viewport and respects reduced-motion preferences. [Container queries](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Containment/Container_size_and_style_queries) · [Motion shared layout](https://motion.dev/docs/react-layout-animations)

## SDK and CLI

The package requires Node.js 26 or newer and includes the `qubi` command. [SDK on npm](https://www.npmjs.com/package/@qubi-protocol/sdk)

```sh
npm install @qubi-protocol/sdk@0.1.2
npx --package @qubi-protocol/sdk@0.1.2 qubi --help
npx --package @qubi-protocol/sdk@0.1.2 qubi demo
```

From the SDK checkout, `npm run qubi -- demo` runs the same synthetic example. [CLI reference](https://github.com/qubi-protocol/sdk/blob/main/docs/CLI.md)

## Local preview

Use Node.js 26. From this repository, install the locked dependencies and start Next.js.

```sh
npm ci
npm run dev
```

Open [the preview](http://localhost:3000/). On a loopback host the demo looks for the backend on port `3001` first, then uses the configured origin. The default is `https://qubi-backend.vercel.app`. Set `NEXT_PUBLIC_QUBI_API_ORIGIN` before the build if you use another backend, or set an empty value for same-origin deployment. The frontend sends fixed fixture identifiers. The API server permits CORS for the site origin.

Run `npm run typecheck` to generate route types and check the project. Run `npm run build` followed by `npm start` for a production preview. On Vercel select **Next.js**, use the frontend repository as the project root, and leave the output directory at its framework default. [Next.js deployment](https://nextjs.org/docs/app/getting-started/deploying) · [Backend API](https://github.com/qubi-protocol/backend)

## Where it fits

An existing app approves a file and who can recover it. The SDK produces a sealed artifact for the app's normal storage or transport. Recipients use their private key to recover the file. For the fixed V14 proof fixture, an auditor can compare the delivery and its public evidence. The local SDK audit checks recovery with generated fixture keys. The separate public evidence interface uses no recipient private key.

```mermaid
flowchart LR
    App[Existing application] --> Approval[Owner approves file and recipients]
    Approval --> Seal[SDK seals the delivery]
    Seal --> Transport[Current storage or transport]
    Transport --> Recipient[Recipient opens the file]
    Transport --> Auditor[Auditor checks published evidence]
```

## Verification architecture

The mission and detailed trace share the `POST /api/demo` workflow. The API runs the npm SDK on newly generated synthetic data. The trace reports the SDK version, all approved recipient recoveries, and the result of an authentication check on deliberately altered ciphertext. The interception story illustrates the risk of stored ciphertext and the purpose of post-quantum key establishment. [NIST explanation of harvest now, decrypt later](https://www.nist.gov/cybersecurity-and-privacy/what-post-quantum-cryptography)

`POST /api/verify` selects one public V14 fixture delivery and one saved receipt. The service recomputes the relevant public records and preprocessing. The browser fallback rebuilds the journal and compares its SHA-256 digest with the archived statement pin. The native STARK checks were replayed separately against archived proofs and are labeled recorded in the UI.

```mermaid
flowchart TD
    User[Interactive mission or detailed trace] --> Status[GET /api/status]
    User -->|Shared live demo workflow| SDKRoute[POST /api/demo]
    SDKRoute --> SDK[Node 26 SDK]
    SDK --> Generate[Generate ephemeral recipient and owner keys]
    Generate --> Seal[Sign approval and seal batch]
    Seal --> LocalAudit[Audit exact inventory and recovery routes]
    LocalAudit --> Open[Decapsulate and authenticate payload]
    Open --> Reject[Retest tampered delivery with its own digest]
    Reject -->|Actual SDK checks| User

    User -->|Receipt and delivery IDs| EvidenceAPI[POST /api/verify]
    EvidenceAPI --> Auth[Check ML-DSA records and trust pins]
    Auth --> Prepare[Recompute public ML-KEM expansion and key hash]
    Prepare --> Journal[Reconstruct framed journal and compare pinned binding]
    Journal -->|Live and pinned checks| User

    User -->|Public-data fallback| Client[Browser reconstructs and hashes journal]
    Client --> Pins[Archived receipt journal fingerprint]
    Pins -->|Fingerprint comparison| User

    Archive[Archived ELF and composite STARK receipt] --> Native[RISC Zero 3.1.0 verifier-only replay]
    Native -->|Approved primary accepts and alternate rejects| Recorded[Recorded result in Demo]
```

The literal journal framing is shared by the Rust guest and public Node replay. It includes the signed approval context, exact capsule, wrapped file key, authenticated body, and deterministically prepared public key fields. The browser checks whether the journal matches the archived pin. The V14 measured verifier still needs end-to-end quantum soundness and a transcript privacy argument. [Raw V14 report](public/evidence/v14-report.json) · [RISC Zero security model](https://dev.risczero.com/api/security-model)

## Related repositories

- [qubi-protocol/frontend](https://github.com/qubi-protocol/frontend) holds the public lab and developer pages.
- [qubi-protocol/backend](https://github.com/qubi-protocol/backend) holds the Next.js API and fixture trace.
- [qubi-protocol/protocol](https://github.com/qubi-protocol/protocol) holds the wire specification, Solana registry, and proof research.
- [qubi-protocol/sdk](https://github.com/qubi-protocol/sdk) holds the TypeScript SDK and CLI.
