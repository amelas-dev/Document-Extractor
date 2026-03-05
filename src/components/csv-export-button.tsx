'use client';

import { DocumentType, ExtractionResult } from '@/lib/types/documents';
import { generateCsv, downloadCsv } from '@/lib/csv';

interface CsvExportButtonProps {
  data: ExtractionResult;
  documentType: DocumentType;
  fileName: string;
  fieldLabels?: Record<string, string>;
  documentFields?: Record<string, string[]>;
}

export default function CsvExportButton({
  data,
  documentType,
  fileName,
  fieldLabels,
  documentFields,
}: CsvExportButtonProps) {
  function handleExport() {
    const csv = generateCsv(data, documentType, fieldLabels, documentFields);
    const csvFileName = fileName.replace(/\.[^.]+$/, '') + '_extracted.csv';
    downloadCsv(csv, csvFileName);
  }

  return (
    <button
      onClick={handleExport}
      className="flex items-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-medium text-brand-gray bg-white border border-gray-300 rounded-lg hover:bg-brand-light transition-colors"
    >
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
        />
      </svg>
      Export CSV
    </button>
  );
}
