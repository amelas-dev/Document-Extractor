/**
 * Represents a single field within a document type definition.
 */
export interface FieldDefinition {
  /** Internal key used in extraction JSON (e.g., "fundName") */
  key: string;
  /** Display label shown in the UI (e.g., "Fund Name") */
  label: string;
  /** Description sent to the AI for extraction guidance */
  description: string;
  /** Alternative field keys the AI might return that map to this field */
  aliases: string[];
  /** Optional per-document-type context note for AI guidance */
  contextNote?: string;
  /** Whether this is a user-added field (not in the original defaults) */
  isCustom?: boolean;
}

/**
 * Represents a complete document type definition with all its fields.
 */
export interface DocumentTypeDefinition {
  /** The document type key (e.g., "lpa", "bank-statement") */
  type: string;
  /** Human-readable label (e.g., "LPA / Side Letter") */
  label: string;
  /** Ordered array of field definitions */
  fields: FieldDefinition[];
}

/**
 * The complete definition library state that gets persisted.
 */
export interface DefinitionLibrary {
  /** Schema version for migration support */
  version: number;
  /** Map of document type key -> definition */
  documentTypes: Record<string, DocumentTypeDefinition>;
}

/**
 * Lightweight format sent to the API with extraction requests.
 * Omits UI-only concerns; includes everything the server needs
 * for prompt generation and alias resolution.
 */
export interface DefinitionLibraryPayload {
  documentTypes: Record<
    string,
    {
      label: string;
      fields: Array<{
        key: string;
        description: string;
        aliases: string[];
        contextNote?: string;
      }>;
    }
  >;
}
