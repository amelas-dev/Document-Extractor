# GP Fund Solutions Data Extractor

AI-powered financial document extraction application built with Next.js 16 and Anthropic Claude. Upload financial documents (PDFs, images, Word, Excel) and automatically extract structured data with source citations.

## Features

**Document Processing**
- Automatic document type classification across 8 financial document types
- Support for PDF, PNG, JPG/JPEG, DOCX, and XLSX/XLS uploads
- Batch upload with drag-and-drop (up to 50 files, 10 MB body size limit)
- Large PDF chunking for documents over 100 pages (split into 80-page chunks)

**AI Extraction**
- Two-stage extraction: unified data + citations in a single call, with a citation-only fallback
- Adaptive thinking: Claude dynamically decides when to reason deeper for complex documents
- Effort-based control: high effort for extraction, medium for citations — optimized cost/quality tradeoff
- Smart concurrency control: up to 5 parallel requests, dynamically adjusted on rate limits
- Automatic retry with exponential backoff (up to 5 retries per document)
- JSON repair for malformed AI responses (unescaped quotes, truncated output, unclosed brackets)
- Handles API overload errors gracefully with automatic retry

**Citation System**
- Verbatim source text snippets with page numbers for every extracted field
- Click-to-highlight: click any field to locate it in the document preview
- Multi-strategy text search: exact, normalized, variant forms, and token-based matching
- Context-aware match scoring with label proximity disambiguation

**Customization**
- Editable field definitions per document type (labels, descriptions, context notes)
- Field alias support with automatic resolution
- Custom user-defined fields persisted in localStorage
- Schema evolution: user customizations survive default schema updates

**Export & Grouping**
- CSV export for individual documents
- Batch CSV export across all completed documents
- Investor grouping: organize documents by investor for group-level analysis and export

## Tech Stack

| Category | Technology | Version |
|---|---|---|
| Framework | Next.js | 16.1.6 |
| UI | React | 19.2.3 |
| Language | TypeScript | 5 |
| AI | Anthropic SDK (Claude Sonnet 4.6) | ^0.74.0 |
| PDF Manipulation | pdf-lib | ^1.17.1 |
| PDF Viewing | react-pdf | ^10.3.0 |
| DOCX Parsing | mammoth | ^1.11.0 |
| Excel Parsing | xlsx | ^0.18.5 |
| CSV Generation | papaparse | ^5.5.3 |
| Styling | Tailwind CSS | 4 |
| Font | Geist (via next/font) | - |
| IDs | uuid | ^13.0.0 |

## Prerequisites

- **Node.js** 18 or later
- **npm** (or yarn/pnpm)
- **Anthropic API key** with access to `claude-sonnet-4-6`

## Getting Started

### Installation

```bash
git clone <repository-url>
cd document-extractor
npm install
```

### Environment Setup

Create a `.env.local` file in the project root:

```
ANTHROPIC_API_KEY=sk-ant-...
```

This is the only environment variable required. The Anthropic SDK reads it automatically.

### Running the App

```bash
# Development server (http://localhost:3000)
npm run dev

# Production build
npm run build

# Start production server
npm start

# Lint
npm run lint
```

## Project Structure

```
src/
  app/
    api/
      extract/route.ts              # Main extraction API endpoint
      extract-citations/route.ts    # Citation fallback API endpoint
    layout.tsx                       # Root layout, metadata, fonts
    page.tsx                         # Main page: upload, queue, orchestration
    globals.css                      # Global styles and Tailwind theme
  components/
    document-list.tsx                # Document cards with status and grouping
    csv-export-button.tsx            # Single-document CSV download
    preview/
      document-preview.tsx           # Preview router (PDF / image / text)
      pdf-preview.tsx                # PDF viewer with highlight support
      image-preview.tsx              # Base64 image viewer
      text-preview.tsx               # Plain text viewer with highlights
    results/
      side-by-side.tsx               # Split view: document preview + data table
      data-table.tsx                 # Editable extracted fields table
    settings/
      settings-panel.tsx             # Settings modal
      document-type-editor.tsx       # Per-type field definition editor
      field-editor-row.tsx           # Individual field editor row
      add-field-form.tsx             # Form to add custom fields
  hooks/
    use-documents.ts                 # Document state CRUD + localStorage
    use-definition-library.ts        # Field definition management + localStorage
    use-settings.ts                  # App settings (investor grouping toggle)
    use-investor-groups.ts           # Investor group CRUD + document assignments
  lib/
    ai/
      extract.ts                     # Core AI logic: extraction, chunking, JSON repair
      prompts.ts                     # Static prompt templates
      prompt-builder.ts              # Dynamic prompt generation from definitions
    parsers/
      docx.ts                        # DOCX to text (mammoth)
      xlsx.ts                        # XLSX to CSV text
    definitions/
      defaults.ts                    # Default field definitions for all 8 types
    types/
      documents.ts                   # Document types, extraction interfaces, labels
      definitions.ts                 # Definition library interfaces
    csv.ts                           # CSV generation (single + group)
    text-search.ts                   # Multi-strategy text search with scoring
```

## Architecture

### Data Flow

```
Upload files (drag-and-drop or file picker)
  |
  v
Queue management (max 5 concurrent, dynamic adjustment)
  |
  v
POST /api/extract (FormData: file + optional definitions)
  |
  v
File type routing:
  PDF   -> Claude API (document type)
  Image -> Claude API (base64 encoded)
  DOCX  -> mammoth text extraction -> Claude API
  XLSX  -> sheet-to-CSV conversion -> Claude API
  |
  v
Claude Sonnet 4.6 (with adaptive thinking) classifies type + extracts fields + citations
  |
  v
JSON parse with repair -> alias resolution -> return to client
  |
  v
If citations missing: queue POST /api/extract-citations (Stage 2)
  |
  v
Display in side-by-side view: document preview | extracted data table
```

### Queue & Concurrency

The client manages two queues:

1. **Extraction queue** -- processes up to 5 documents in parallel. On a rate limit (HTTP 429):
   - Concurrency is halved
   - All processing pauses for the `retry-after` duration
   - On the first success after a pause, concurrency recovers to 75% of the pre-limit level
   - Every 2 consecutive successes, concurrency increments by 1

2. **Citation queue** -- processes one request at a time to avoid competing with extractions. Shares the same pause timer as the extraction queue.

### PDF Chunking

Documents over 100 pages are split into 80-page chunks using pdf-lib:

- The first chunk receives full classification and extraction
- Subsequent chunks are processed sequentially with retry logic
- Results are merged: scalar fields use the first non-N/A value; transactions are concatenated
- Citation page numbers are offset by `chunkIndex * 80` to stay accurate

### JSON Repair

Claude responses occasionally contain malformed JSON (verbatim document text with unescaped characters). The repair pipeline:

1. `repairJsonStrings()` -- character-by-character escaping of unescaped quotes and control characters
2. `tryRepairJson()` -- removes trailing commas, closes unclosed strings/brackets/braces
3. **Last resort** -- strips citation blocks from the JSON and sets `citationsFallbackNeeded = true`

## Supported Document Types

| Type Key | Label | Key Fields |
|---|---|---|
| `lpa` | LPA / Side Letter | Fund Name, GP, LP, Commitment Amount, Management Fee %, Carried Interest %, Preferred Return %, Key Provisions |
| `agreement` | Investment / Loan / Bond Agreement | Agreement Type, Issuer, Principal Amount, Interest Rate, Maturity Date, Covenants, Governing Law |
| `bank-statement` | Bank Statement | Bank Name, Account Holder, Opening/Closing Balance, Total Deposits/Withdrawals, Transactions |
| `valuation` | Investment / Asset Valuation | Asset/Fund Name, NAV, IRR, MOIC, Cost Basis, Units Held, Price Per Unit |
| `loan-statement` | Loan Statement | Loan Number, Borrower, Current Balance, Principal/Interest Due, Late Fees, Transactions |
| `promissory-note` | Promissory Note | Maker, Payee, Principal Amount, Interest Rate, Convertible (Y/N), Maturity Date, Default Provisions |
| `unit-purchase-agreement` | Unit Purchase Agreement | Buyer, Seller, Units Purchased, Total Purchase Price, Closing Date, Representations, Indemnification |
| `schedule-k1` | Schedule K-1 (Form 1065) | 50+ fields covering Parts I-III, partnership/partner info, capital account, liabilities, Boxes 1-23 |

Bank statements and loan statements include a `transactions[]` array with date, description, amount, type, and balance per row.

## Configuration & Customization

### Field Definitions

Open the settings panel (gear icon) to customize extraction schemas per document type:

- **Edit labels** -- change how field names display in the data table
- **Edit descriptions** -- modify the AI guidance text for more accurate extraction
- **Add context notes** -- provide additional extraction hints to Claude
- **Add aliases** -- define alternative field keys the AI might return (automatically resolved to canonical keys)
- **Add/remove custom fields** -- extend any document type with new fields

Changes are persisted in `localStorage` (key: `gpfs-definition-library`). On app load, stored customizations are merged with code defaults -- user edits are preserved while new default fields are picked up automatically. Individual document types or the entire library can be reset to defaults.

### Investor Grouping

Toggle investor grouping in settings to organize documents by investor. When enabled:

- Create named investor groups
- Assign documents to groups
- Export group-level CSV with all documents in a group

Settings are stored in `localStorage` (key: `gpfs-settings`).

## API Reference

### POST `/api/extract`

Main extraction endpoint. Accepts multipart form data.

**Request:**

| Field | Type | Required | Description |
|---|---|---|---|
| `file` | File | Yes | Document to extract from (PDF, PNG, JPG, DOCX, XLSX) |
| `definitions` | string | No | JSON-serialized definition library payload for custom fields |

**Success Response (200):**

```json
{
  "success": true,
  "documentType": "lpa",
  "data": { "fundName": "...", "generalPartner": "...", ... },
  "rawText": "...",
  "citations": { "fundName": { "sourceText": "...", "sourcePage": 1 } },
  "transactionCitations": [],
  "citationsFallbackNeeded": false
}
```

`rawText` is included only for DOCX/XLSX files (the parsed text used for extraction).
`citationsFallbackNeeded` is `true` when citations were stripped during JSON repair.

**Error Responses:**

| Status | Description |
|---|---|
| 400 | Unsupported file format or missing file |
| 413 | Document exceeds size limits |
| 429 | Rate limit reached (includes `retryAfter` in response body) |
| 500 | Server error during extraction |

### POST `/api/extract-citations`

Citation fallback endpoint. Called when the main extraction did not return citations.

**Request:**

| Field | Type | Required | Description |
|---|---|---|---|
| `file` | File | Yes | Original document |
| `documentType` | string | Yes | Document type from initial extraction |
| `data` | string | Yes | JSON-serialized extracted data |
| `definitions` | string | No | JSON-serialized definition library payload |

**Success Response (200):**

```json
{
  "success": true,
  "citations": { "fundName": { "sourceText": "...", "sourcePage": 1 } },
  "transactionCitations": [{ "date": { "sourceText": "...", "sourcePage": 2 } }]
}
```

## Technical Details

### Model Configuration

All API calls use Claude Sonnet 4.6 with adaptive thinking enabled. The effort parameter controls reasoning depth:

| Call Type | max_tokens | Effort | Thinking | Purpose |
|---|---|---|---|---|
| Unified extraction | 64,000 | `high` | Adaptive | Classify + extract + cite in one pass |
| Citation fallback | 32,768 | `medium` | Adaptive | Locate citations for already-extracted data |

Adaptive thinking lets Claude dynamically decide when to reason deeper -- complex multi-page financial documents get more thorough analysis, while simpler documents are processed faster. The `high` effort level is used for extraction (complex reasoning across many fields) and `medium` for citations (simpler locate-and-match task).

### Rate Limit Handling

| Parameter | Value |
|---|---|
| Max concurrent extractions | 5 |
| Max retries per document | 5 |
| Ramp-up threshold | 2 consecutive successes to increment concurrency |
| Recovery strategy | 75% of pre-limit concurrency on first success after pause |
| Citation concurrency | 1 (sequential) |

### Citation Search

When a user clicks a field to highlight it in the document preview, the text search system uses multiple strategies in order:

1. **Exact match** -- case-insensitive substring search
2. **Normalized match** -- strips currency symbols, commas, and percentage signs
3. **Variant forms** -- handles PDF rendering differences (e.g., `$4,800,000` vs `4800000`)
4. **Token-based regex** -- splits value into tokens and searches with 0-20 character gaps

Matches are scored by surrounding context: delimiters (+40 after colon/equals), word boundaries, label proximity (within 300 characters of field label), and numeric density.

### Alias Resolution

Field definitions can specify aliases -- alternative keys the AI might return. After extraction, `resolveAliases()` in `prompt-builder.ts` remaps any aliased keys back to their canonical form. This applies to both extracted data and citation maps.

## Deployment

- **Environment variable**: Set `ANTHROPIC_API_KEY` in your deployment environment
- **Body size limit**: Configured to 10 MB in `next.config.ts` (`serverActions.bodySizeLimit`)
- **Canvas alias**: Webpack and Turbopack both alias `canvas: false` for react-pdf compatibility
- **No database**: All client state uses localStorage -- no database or external storage required
- **Considerations for production**: Ensure an adequate Anthropic API rate limit tier; consider a proxy layer to protect the API key; add persistent storage if extraction results need to survive across browsers/sessions
