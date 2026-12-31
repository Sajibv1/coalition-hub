"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from "lucide-react";
import { useLocale } from "@/components/locale-provider";
import { PriorityBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  parseBulkGapCsv,
  SAMPLE_IMPORT_CSV,
  type CsvImportPreviewRow,
} from "@/lib/domain/import-csv";
import {
  formatLocaleNumber,
  formatLocalizedCategory,
} from "@/lib/i18n/formatters";
import { cn } from "@/lib/utils";

interface BulkCsvImporterProps {
  scenarioId: string;
  existingZoneCodes: readonly string[];
  onImported: (count: number) => void;
  onCancel: () => void;
}

export function BulkCsvImporter({
  scenarioId,
  existingZoneCodes,
  onImported,
  onCancel,
}: BulkCsvImporterProps) {
  const { locale } = useLocale();
  const isBn = locale === "bn";

  const [csvText, setCsvText] = React.useState("");
  const [skipDuplicates, setSkipDuplicates] = React.useState(true);
  const [isDragging, setIsDragging] = React.useState(false);
  const [importing, setImporting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const previewRows = React.useMemo<CsvImportPreviewRow[]>(
    () => (csvText.trim() ? parseBulkGapCsv(csvText, existingZoneCodes) : []),
    [csvText, existingZoneCodes]
  );

  const validRows = React.useMemo(
    () => previewRows.filter((r) => r.parsed !== null),
    [previewRows]
  );

  const importableRows = React.useMemo(
    () =>
      skipDuplicates
        ? validRows.filter((r) => !r.duplicateWarning)
        : validRows,
    [validRows, skipDuplicates]
  );

  const invalidCount = previewRows.length - validRows.length;
  const duplicateCount = previewRows.filter((r) => r.duplicateWarning).length;

  function handleFileRead(file: File | undefined) {
    if (!file) return;
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  }

  function handleDownloadTemplate() {
    const blob = new Blob([SAMPLE_IMPORT_CSV], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "coalitionhub-gap-import-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport() {
    if (importableRows.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      const res = await fetch("/api/gaps/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenario_id: scenarioId,
          skip_duplicates: skipDuplicates,
          rows: importableRows.map((r) => r.parsed),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        imported_count?: number;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Bulk import failed.");
        return;
      }
      setCsvText("");
      onImported(json.imported_count ?? importableRows.length);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Network error during CSV import."
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFileRead(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-2.5 rounded-lg border-2 border-dashed p-5 text-center transition-colors",
          isDragging
            ? "border-primary bg-primary-soft/50"
            : "border-border bg-muted/30"
        )}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/20 bg-card text-primary">
          <FileSpreadsheet className="h-4 w-4" />
        </span>
        <div>
          <p className="text-xs font-semibold text-foreground">
            {isBn
              ? "সিএসভি স্প্রেডশিট এখানে টেনে ছাড়ুন অথবা ফাইল বেছে নিন"
              : "Drop a CSV spreadsheet here or choose a file"}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
            zone_code, zone_name, category, quantity_needed, priority
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-2 pt-1">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => handleFileRead(e.target.files?.[0])}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            {isBn ? "সিএসভি ফাইল খুলুন" : "Choose CSV"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              setError(null);
              setCsvText(SAMPLE_IMPORT_CSV);
            }}
          >
            {isBn ? "নমুনা ৩টি সারি লোড করুন" : "Load 3 Sample Rows"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={handleDownloadTemplate}
          >
            <Download className="h-3.5 w-3.5" />
            {isBn ? "টেমপ্লেট নামান" : "Template"}
          </Button>
        </div>
      </div>

      {/* Preview Table */}
      {previewRows.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="success">
              <CheckCircle2 className="h-3 w-3" />
              {formatLocaleNumber(validRows.length, locale)}{" "}
              {isBn ? "টি বৈধ সারি" : "valid rows"}
            </Badge>
            {invalidCount > 0 && (
              <Badge variant="destructive">
                {formatLocaleNumber(invalidCount, locale)}{" "}
                {isBn ? "টি ত্রুটিপূর্ণ" : "invalid"}
              </Badge>
            )}
            {duplicateCount > 0 && (
              <>
                <Badge variant="warning">
                  <AlertTriangle className="h-3 w-3" />
                  {formatLocaleNumber(duplicateCount, locale)}{" "}
                  {isBn ? "টি ডুপ্লিকেট কোড বাদ যাবে" : "duplicate zone codes"}
                </Badge>
                <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-border accent-primary"
                  />
                  {isBn
                    ? "ডুপ্লিকেট এলাকা কোড বাদ দিন"
                    : "Skip duplicate zone codes"}
                </label>
              </>
            )}
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[560px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-[11px] font-semibold text-muted-foreground">
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">{isBn ? "এলাকা কোড" : "Zone Code"}</th>
                  <th className="px-3 py-2">{isBn ? "এলাকার নাম" : "Zone Name"}</th>
                  <th className="px-3 py-2">{isBn ? "সামগ্রী" : "Category"}</th>
                  <th className="px-3 py-2">{isBn ? "পরিমাণ" : "Qty"}</th>
                  <th className="px-3 py-2">{isBn ? "অগ্রাধিকার" : "Priority"}</th>
                  <th className="px-3 py-2">{isBn ? "যাচাই" : "Check"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {previewRows.map((row) => (
                  <tr
                    key={row.lineNumber}
                    className={
                      row.parsed
                        ? row.duplicateWarning
                          ? "bg-warn-bg/35"
                          : "bg-card"
                        : "bg-crit-bg/45"
                    }
                  >
                    <td className="px-3 py-2 font-mono text-muted-foreground">
                      {row.lineNumber}
                    </td>
                    <td className="px-3 py-2 font-mono font-semibold text-primary">
                      {row.parsed?.zone_code ?? row.raw.zone_code ?? "-"}
                    </td>
                    <td className="px-3 py-2 font-medium text-foreground">
                      {row.parsed?.zone_name ?? row.raw.zone_name ?? "-"}
                    </td>
                    <td className="px-3 py-2">
                      {row.parsed
                        ? formatLocalizedCategory(row.parsed.category, locale)
                        : row.raw.category ?? "-"}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums">
                      {row.parsed
                        ? formatLocaleNumber(row.parsed.quantity_needed, locale)
                        : row.raw.quantity_needed ?? "-"}
                    </td>
                    <td className="px-3 py-2">
                      {row.parsed ? (
                        <PriorityBadge priority={row.parsed.priority} />
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {row.parsed ? (
                        row.duplicateWarning ? (
                          <span className="text-[11px] font-medium text-warn">
                            {isBn ? "ডুপ্লিকেট কোড" : "Duplicate code"}
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-ok">
                            {isBn ? "প্রস্তুত" : "Ready"}
                          </span>
                        )
                      ) : (
                        <span className="text-[11px] text-crit">
                          {row.errors[0]}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-md border border-crit-border bg-crit-bg px-3 py-2 text-xs text-crit"
        >
          {error}
        </div>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel}>
          {isBn ? "বাতিল" : "Cancel"}
        </Button>
        <Button
          type="button"
          disabled={importing || importableRows.length === 0}
          onClick={() => void handleImport()}
        >
          {importing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {isBn ? "ইমপোর্ট হচ্ছে..." : "Importing..."}
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" />
              {isBn
                ? `${formatLocaleNumber(importableRows.length, locale)}টি চাহিদা বোর্ডে যোগ করুন`
                : `Import ${importableRows.length} Gaps to Board & Map`}
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
