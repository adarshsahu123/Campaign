'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Upload,
  FileSpreadsheet,
  FileText,
  X,
  Check,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Download,
  FileCheck,
} from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/stores/auth-store';
import { api } from '@/lib/api-client';
import type { BulkImportResponse } from '@/types/api';
import { useMutation } from '@tanstack/react-query';

interface ImportStep {
  id: number;
  title: string;
  description: string;
}

const steps: ImportStep[] = [
  { id: 1, title: 'Upload File', description: 'Choose your CSV or Excel file' },
  { id: 2, title: 'Map Fields', description: 'Match your columns to contact fields' },
  { id: 3, title: 'Review', description: 'Preview and validate your data' },
  { id: 4, title: 'Import', description: 'Complete the import process' },
];

interface ParsedRow {
  [key: string]: string;
}

interface FieldMapping {
  [csvColumn: string]: string; // Maps CSV column to contact field
}

export default function ImportContactsPage() {
  const router = useRouter();
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<ParsedRow[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [fieldMapping, setFieldMapping] = useState<FieldMapping>({});
  const [importResults, setImportResults] = useState<{
    total: number;
    success: number;
    failed: number;
    skipped?: number;
    updated?: number;
    errors: string[];
  } | null>(null);

  const contactFields = [
    { value: '', label: 'Skip this column' },
    { value: 'email', label: 'Email' },
    { value: 'phone', label: 'Phone' },
    { value: 'firstName', label: 'First Name' },
    { value: 'lastName', label: 'Last Name' },
    { value: 'company', label: 'Company' },
    { value: 'city', label: 'City' },
    { value: 'state', label: 'State' },
    { value: 'country', label: 'Country' },
    { value: 'tags', label: 'Tags (comma-separated)' },
  ];

  // Parse CSV file
  const parseCSV = (text: string): ParsedRow[] => {
    const lines = text.split('\n').filter((line) => line.trim());
    if (lines.length === 0) return [];

    const headers = lines[0].split(',').map((h) => h.trim().replace(/"/g, ''));
    const rows: ParsedRow[] = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map((v) => v.trim().replace(/"/g, ''));
      const row: ParsedRow = {};
      headers.forEach((header, index) => {
        row[header] = values[index] || '';
      });
      rows.push(row);
    }

    return rows;
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = event.target.files?.[0];
    if (!uploadedFile) return;

    // Validate file type
    const validTypes = [
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];
    const validExtensions = ['.csv', '.xlsx', '.xls'];

    const fileExtension = uploadedFile.name.split('.').pop()?.toLowerCase();
    const isValidType =
      validTypes.includes(uploadedFile.type) ||
      (fileExtension && validExtensions.includes(`.${fileExtension}`));

    if (!isValidType) {
      toast({
        title: 'Invalid file type',
        description: 'Please upload a CSV or Excel file',
        variant: 'destructive',
      });
      return;
    }

    setFile(uploadedFile);

    // Parse file
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const data = parseCSV(text);
      setParsedData(data);
      setHeaders(Object.keys(data[0] || {}));
      setCurrentStep(2);
    };
    reader.readAsText(uploadedFile);
  };

  const handleMappingChange = (csvColumn: string, contactField: string) => {
    setFieldMapping((prev) => ({
      ...prev,
      [csvColumn]: contactField,
    }));
  };

  const autoMapFields = () => {
    const mapping: FieldMapping = {};
    headers.forEach((header) => {
      const lowerHeader = header.toLowerCase();
      const matchedField = contactFields.find((field) => {
        if (!field.value) return false;
        return (
          lowerHeader.includes(field.value.toLowerCase()) ||
          lowerHeader.includes(field.label.toLowerCase())
        );
      });
      if (matchedField) {
        mapping[header] = matchedField.value;
      }
    });
    setFieldMapping(mapping);
  };

  const importMutation = useMutation({
    mutationFn: async (contacts: any[]) => {
      // Use bulk import endpoint for better performance
      const response = await api.post<BulkImportResponse>(`/contacts/bulk-import?workspaceId=${workspace?.id}`, {
        contacts,
        skipDuplicates: true, // Skip duplicates by default
        updateDuplicates: false, // Don't update existing contacts
      });

      // Transform response to match expected format
      return {
        total: contacts.length,
        success: response.imported || (response.success ? contacts.length : 0),
        failed: response.failed || 0,
        skipped: response.skipped || 0,
        updated: response.updated || 0,
        errors: (response.errors || []).map((err) => 
          `Row ${err.row}: ${err.contact} - ${err.error}`
        ),
      };
    },
    onSuccess: (results) => {
      setImportResults(results);
      setCurrentStep(4);
      toast({
        title: 'Import completed',
        description: `${results.success} contacts imported successfully`,
      });
    },
    onError: () => {
      toast({
        title: 'Import failed',
        description: 'An error occurred during import',
        variant: 'destructive',
      });
    },
  });

  const handleImport = () => {
    const contacts = parsedData
      .map((row) => {
        const contact: any = {};
        Object.entries(fieldMapping).forEach(([csvColumn, contactField]) => {
          if (contactField && row[csvColumn]) {
            if (contactField === 'tags') {
              contact.tags = row[csvColumn].split(',').map((t) => t.trim()).filter(Boolean);
            } else {
              contact[contactField] = row[csvColumn];
            }
          }
        });
        return contact;
      })
      .filter((c) => c.email || c.phone);

    importMutation.mutate(contacts);
  };

  const canProceedToStep2 = file !== null && parsedData.length > 0;
  const canProceedToStep3 =
    Object.values(fieldMapping).some((field) => field === 'email' || field === 'phone');
  const canProceedToStep4 = parsedData.length > 0;

  return (
    <>
      <Header
        title="Import Contacts"
        description="Upload a CSV or Excel file to import contacts"
      />

      <div className="p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Progress Steps */}
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                {steps.map((step, index) => (
                  <div key={step.id} className="flex items-center flex-1">
                    <div className="flex flex-col items-center flex-1">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold transition-all ${
                          currentStep > step.id
                            ? 'bg-primary text-primary-foreground'
                            : currentStep === step.id
                            ? 'bg-primary text-primary-foreground ring-4 ring-primary/20'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {currentStep > step.id ? (
                          <Check className="w-5 h-5" />
                        ) : (
                          step.id
                        )}
                      </div>
                      <div className="mt-2 text-center">
                        <div
                          className={`text-sm font-medium ${
                            currentStep >= step.id ? 'text-foreground' : 'text-muted-foreground'
                          }`}
                        >
                          {step.title}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {step.description}
                        </div>
                      </div>
                    </div>
                    {index < steps.length - 1 && (
                      <div
                        className={`h-1 flex-1 mx-2 rounded ${
                          currentStep > step.id ? 'bg-primary' : 'bg-muted'
                        }`}
                      />
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Step 1: Upload File */}
          {currentStep === 1 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <Card>
                <CardHeader>
                  <CardTitle>Upload Your File</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="border-2 border-dashed border-border rounded-xl p-12 text-center hover:border-primary transition-colors">
                    <input
                      type="file"
                      accept=".csv,.xlsx,.xls"
                      onChange={handleFileUpload}
                      className="hidden"
                      id="file-upload"
                    />
                    <label
                      htmlFor="file-upload"
                      className="cursor-pointer flex flex-col items-center"
                    >
                      <Upload className="w-12 h-12 text-muted-foreground mb-4" />
                      <div className="text-lg font-semibold mb-2">
                        Click to upload or drag and drop
                      </div>
                      <div className="text-sm text-muted-foreground">
                        CSV or Excel files (max 10MB)
                      </div>
                    </label>
                  </div>

                  {file && (
                    <div className="flex items-center gap-3 p-4 bg-muted rounded-lg">
                      <FileSpreadsheet className="w-5 h-5 text-primary" />
                      <div className="flex-1">
                        <div className="font-medium">{file.name}</div>
                        <div className="text-sm text-muted-foreground">
                          {(file.size / 1024).toFixed(2)} KB
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setFile(null);
                          setParsedData([]);
                          setHeaders([]);
                        }}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  )}

                  <div className="pt-4 border-t">
                    <div className="text-sm font-medium mb-2">Expected Format:</div>
                    <div className="text-sm text-muted-foreground space-y-1">
                      <div>• First row should contain column headers</div>
                      <div>• Required: Email OR Phone</div>
                      <div>• Optional: First Name, Last Name, Company, City, State, Country, Tags</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Step 2: Map Fields */}
          {currentStep === 2 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Map Your Fields</CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        Match your CSV columns to contact fields
                      </p>
                    </div>
                    <Button variant="outline" size="sm" onClick={autoMapFields}>
                      Auto-map Fields
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {headers.map((header) => (
                      <div key={header} className="flex items-center gap-4">
                        <div className="flex-1 font-medium">{header}</div>
                        <div className="flex-1">
                          <select
                            value={fieldMapping[header] || ''}
                            onChange={(e) => handleMappingChange(header, e.target.value)}
                            className="w-full h-10 rounded-xl border border-input bg-background px-4 text-sm"
                          >
                            {contactFields.map((field) => (
                              <option key={field.value} value={field.value}>
                                {field.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>

                  {!canProceedToStep3 && (
                    <div className="mt-4 p-3 bg-warning/10 border border-warning/20 rounded-lg flex items-center gap-2 text-sm text-warning-foreground">
                      <AlertCircle className="w-4 h-4" />
                      At least one column must be mapped to Email or Phone
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Step 3: Review */}
          {currentStep === 3 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <Card>
                <CardHeader>
                  <CardTitle>Review Your Data</CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    Preview the first 10 contacts that will be imported
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          {Object.entries(fieldMapping)
                            .filter(([_, field]) => field)
                            .map(([csvColumn, contactField]) => (
                              <th key={csvColumn} className="text-left p-2 font-medium">
                                {contactFields.find((f) => f.value === contactField)?.label ||
                                  contactField}
                              </th>
                            ))}
                        </tr>
                      </thead>
                      <tbody>
                        {parsedData.slice(0, 10).map((row, index) => (
                          <tr key={index} className="border-b">
                            {Object.entries(fieldMapping)
                              .filter(([_, field]) => field)
                              .map(([csvColumn, contactField]) => (
                                <td key={csvColumn} className="p-2">
                                  {contactField === 'tags'
                                    ? row[csvColumn]
                                        .split(',')
                                        .map((t) => (
                                          <Badge key={t} variant="secondary" className="mr-1">
                                            {t.trim()}
                                          </Badge>
                                        ))
                                    : row[csvColumn] || (
                                        <span className="text-muted-foreground">—</span>
                                      )}
                                </td>
                              ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="mt-4 text-sm text-muted-foreground">
                    Showing 10 of {parsedData.length} contacts
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Step 4: Results */}
          {currentStep === 4 && importResults && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <Card>
                <CardHeader>
                  <CardTitle>Import Complete</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-4 bg-muted rounded-lg text-center">
                      <div className="text-2xl font-bold">{importResults.total}</div>
                      <div className="text-sm text-muted-foreground">Total</div>
                    </div>
                    <div className="p-4 bg-emerald-500/10 rounded-lg text-center">
                      <div className="text-2xl font-bold text-emerald-500">
                        {importResults.success}
                      </div>
                      <div className="text-sm text-muted-foreground">Imported</div>
                    </div>
                    {importResults.skipped !== undefined && importResults.skipped > 0 && (
                      <div className="p-4 bg-yellow-500/10 rounded-lg text-center">
                        <div className="text-2xl font-bold text-yellow-500">
                          {importResults.skipped}
                        </div>
                        <div className="text-sm text-muted-foreground">Skipped</div>
                      </div>
                    )}
                    {importResults.updated !== undefined && importResults.updated > 0 && (
                      <div className="p-4 bg-blue-500/10 rounded-lg text-center">
                        <div className="text-2xl font-bold text-blue-500">
                          {importResults.updated}
                        </div>
                        <div className="text-sm text-muted-foreground">Updated</div>
                      </div>
                    )}
                    <div className="p-4 bg-destructive/10 rounded-lg text-center">
                      <div className="text-2xl font-bold text-destructive">
                        {importResults.failed}
                      </div>
                      <div className="text-sm text-muted-foreground">Failed</div>
                    </div>
                  </div>

                  {importResults.errors.length > 0 && (
                    <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
                      <div className="font-medium mb-2 text-destructive">Errors:</div>
                      <div className="text-sm space-y-1 max-h-40 overflow-y-auto">
                        {importResults.errors.slice(0, 10).map((error, index) => (
                          <div key={index}>{error}</div>
                        ))}
                        {importResults.errors.length > 10 && (
                          <div className="text-muted-foreground">
                            ...and {importResults.errors.length - 10} more errors
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              onClick={() => {
                if (currentStep > 1) {
                  setCurrentStep(currentStep - 1);
                } else {
                  router.push('/contacts');
                }
              }}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {currentStep === 1 ? 'Cancel' : 'Back'}
            </Button>

            <div className="flex gap-2">
              {currentStep < 4 && (
                <Button
                  variant="gradient"
                  onClick={() => {
                    if (currentStep === 2 && canProceedToStep3) {
                      setCurrentStep(3);
                    } else if (currentStep === 3 && canProceedToStep4) {
                      handleImport();
                    }
                  }}
                  disabled={
                    (currentStep === 2 && !canProceedToStep3) ||
                    (currentStep === 3 && importMutation.isPending)
                  }
                >
                  {currentStep === 3 ? (
                    importMutation.isPending ? (
                      'Importing...'
                    ) : (
                      'Start Import'
                    )
                  ) : (
                    <>
                      Next
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </>
                  )}
                </Button>
              )}
              {currentStep === 4 && (
                <Button variant="gradient" onClick={() => router.push('/contacts')}>
                  View Contacts
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

