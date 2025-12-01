'use client';

import { useState } from 'react';
import { Plus, X, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

interface SegmentRule {
  field: string;
  operator: string;
  value?: any;
}

interface SegmentCondition {
  operator: 'AND' | 'OR';
  rules: (SegmentRule | SegmentCondition)[];
}

interface SegmentBuilderProps {
  rules: SegmentCondition | SegmentRule | null;
  onChange: (rules: SegmentCondition | SegmentRule | null) => void;
}

const FIELD_OPTIONS = [
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'firstName', label: 'First Name' },
  { value: 'lastName', label: 'Last Name' },
  { value: 'company', label: 'Company' },
  { value: 'city', label: 'City' },
  { value: 'state', label: 'State' },
  { value: 'country', label: 'Country' },
  { value: 'tags', label: 'Tags' },
  { value: 'status', label: 'Status' },
];

const OPERATOR_OPTIONS: Record<string, { value: string; label: string }[]> = {
  email: [
    { value: 'contains', label: 'Contains' },
    { value: 'equals', label: 'Equals' },
    { value: 'exists', label: 'Exists' },
    { value: 'notExists', label: 'Does not exist' },
  ],
  phone: [
    { value: 'contains', label: 'Contains' },
    { value: 'equals', label: 'Equals' },
    { value: 'exists', label: 'Exists' },
    { value: 'notExists', label: 'Does not exist' },
  ],
  tags: [
    { value: 'hasTag', label: 'Has tag' },
    { value: 'notHasTag', label: 'Does not have tag' },
    { value: 'hasAnyTag', label: 'Has any of' },
    { value: 'hasAllTags', label: 'Has all of' },
  ],
  status: [
    { value: 'equals', label: 'Is' },
    { value: 'notEquals', label: 'Is not' },
  ],
  default: [
    { value: 'contains', label: 'Contains' },
    { value: 'equals', label: 'Equals' },
    { value: 'notEquals', label: 'Does not equal' },
    { value: 'exists', label: 'Exists' },
    { value: 'notExists', label: 'Does not exist' },
  ],
};

export function SegmentBuilder({ rules, onChange }: SegmentBuilderProps) {
  const [rootCondition, setRootCondition] = useState<SegmentCondition>(
    rules && 'operator' in rules
      ? (rules as SegmentCondition)
      : {
          operator: 'AND',
          rules: rules ? [rules as SegmentRule] : [],
        }
  );

  const updateRootCondition = (condition: SegmentCondition) => {
    setRootCondition(condition);
    onChange(condition);
  };

  const addRule = () => {
    const newRule: SegmentRule = {
      field: 'email',
      operator: 'contains',
      value: '',
    };
    updateRootCondition({
      ...rootCondition,
      rules: [...rootCondition.rules, newRule],
    });
  };

  const updateRule = (index: number, updatedRule: SegmentRule | SegmentCondition) => {
    const newRules = [...rootCondition.rules];
    newRules[index] = updatedRule;
    updateRootCondition({
      ...rootCondition,
      rules: newRules,
    });
  };

  const removeRule = (index: number) => {
    const newRules = rootCondition.rules.filter((_, i) => i !== index);
    updateRootCondition({
      ...rootCondition,
      rules: newRules,
    });
  };

  const getOperators = (field: string) => {
    return OPERATOR_OPTIONS[field] || OPERATOR_OPTIONS.default;
  };

  const renderRule = (rule: SegmentRule | SegmentCondition, index: number, depth: number = 0) => {
    if ('operator' in rule && 'rules' in rule) {
      // It's a condition group
      const condition = rule as SegmentCondition;
      return (
        <div key={index} className="ml-4 border-l-2 border-muted pl-4 space-y-2">
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="outline">{condition.operator}</Badge>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => removeRule(index)}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
          {condition.rules.map((r, i) => (
            <div key={i}>{renderRule(r, i, depth + 1)}</div>
          ))}
        </div>
      );
    }

    // It's a simple rule
    const simpleRule = rule as SegmentRule;
    const operators = getOperators(simpleRule.field);

    return (
      <div key={index} className="flex items-start gap-2 p-3 bg-muted/50 rounded-lg">
        <div className="flex-1 grid grid-cols-3 gap-2">
          <select
            className="px-3 py-2 bg-background border rounded-md text-sm"
            value={simpleRule.field}
            onChange={(e) => {
              const newField = e.target.value;
              const newOperators = getOperators(newField);
              updateRule(index, {
                ...simpleRule,
                field: newField,
                operator: newOperators[0].value,
                value: '',
              });
            }}
          >
            {FIELD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            className="px-3 py-2 bg-background border rounded-md text-sm"
            value={simpleRule.operator}
            onChange={(e) => {
              updateRule(index, {
                ...simpleRule,
                operator: e.target.value,
                value: '',
              });
            }}
          >
            {operators.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {!['exists', 'notExists'].includes(simpleRule.operator) && (
            <Input
              placeholder="Value"
              value={simpleRule.value || ''}
              onChange={(e) => {
                updateRule(index, {
                  ...simpleRule,
                  value: e.target.value,
                });
              }}
              className="text-sm"
            />
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => removeRule(index)}
        >
          <X className="w-4 h-4" />
        </Button>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {rootCondition.rules.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <p className="mb-4">No rules added yet</p>
          <Button variant="outline" onClick={addRule}>
            <Plus className="w-4 h-4 mr-2" />
            Add Rule
          </Button>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {rootCondition.rules.map((rule, index) => (
              <div key={index}>{renderRule(rule, index)}</div>
            ))}
          </div>
          <div className="flex items-center gap-2 pt-2 border-t">
            <Button variant="outline" size="sm" onClick={addRule}>
              <Plus className="w-4 h-4 mr-2" />
              Add Rule
            </Button>
            <select
              className="px-3 py-2 bg-background border rounded-md text-sm"
              value={rootCondition.operator}
              onChange={(e) => {
                updateRootCondition({
                  ...rootCondition,
                  operator: e.target.value as 'AND' | 'OR',
                });
              }}
            >
              <option value="AND">Match ALL rules (AND)</option>
              <option value="OR">Match ANY rule (OR)</option>
            </select>
          </div>
        </>
      )}
    </div>
  );
}

