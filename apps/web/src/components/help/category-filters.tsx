'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { KnowledgeBaseArticle } from './knowledge-base-articles';

interface CategoryFiltersProps {
  categories: string[];
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  articles: KnowledgeBaseArticle[];
}

export function CategoryFilters({
  categories,
  selectedCategory,
  onCategoryChange,
  articles,
}: CategoryFiltersProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {categories.map((category) => (
        <Button
          key={category}
          variant={selectedCategory === category ? 'default' : 'outline'}
          size="sm"
          onClick={() => onCategoryChange(category)}
          className="gap-2"
        >
          {category}
          {category !== 'All' && (
            <Badge variant="secondary" className="ml-1 text-xs">
              {articles.filter((a) => a.category === category).length}
            </Badge>
          )}
        </Button>
      ))}
    </div>
  );
}







