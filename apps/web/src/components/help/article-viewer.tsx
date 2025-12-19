'use client';

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowRight } from 'lucide-react';
import type { KnowledgeBaseArticle } from './knowledge-base-articles';

interface ArticleViewerProps {
  article: KnowledgeBaseArticle;
  onBack: () => void;
}

export function ArticleViewer({ article, onBack }: ArticleViewerProps) {
  const Icon = article.icon;

  return (
    <div className="space-y-6">
      <Button variant="ghost" onClick={onBack} className="gap-2">
        <ArrowRight className="w-4 h-4 rotate-180" />
        Back to Articles
      </Button>
      <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
        {/* Table of Contents */}
        <Card className="h-fit lg:sticky lg:top-6">
          <CardHeader>
            <CardTitle className="text-base">Table of Contents</CardTitle>
          </CardHeader>
          <CardContent>
            <nav className="space-y-2">
              {article.sections?.map((section, index) => (
                <a
                  key={index}
                  href={`#section-${index}`}
                  className="block text-sm text-muted-foreground hover:text-foreground transition-colors py-1.5 px-2 rounded-md hover:bg-muted"
                >
                  {section.title}
                </a>
              ))}
            </nav>
          </CardContent>
        </Card>

        {/* Article Content */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-primary/10">
                <Icon className="w-6 h-6 text-primary" />
              </div>
              <div className="flex-1">
                <CardTitle className="text-2xl">{article.title}</CardTitle>
                <CardDescription className="text-base mt-1">
                  {article.description}
                </CardDescription>
              </div>
              <Badge variant="secondary" className="ml-auto">
                {article.category}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-8">
              {article.sections?.map((section, index) => (
                <div key={index} id={`section-${index}`} className="scroll-mt-6 space-y-4">
                  <h3 className="text-xl font-semibold text-foreground border-b border-border pb-3">
                    {section.title}
                  </h3>
                  {section.content && (
                    <p className="text-base text-muted-foreground leading-relaxed">
                      {section.content}
                    </p>
                  )}
                  {section.items && (
                    <div className="space-y-3 mt-4">
                      {section.type === 'ordered' ? (
                        <ol className="list-decimal list-inside space-y-3 text-muted-foreground ml-2">
                          {section.items.map((item, itemIndex) => (
                            <li key={itemIndex} className="pl-3 leading-relaxed">
                              {item}
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <ul className="list-disc list-inside space-y-3 text-muted-foreground ml-2">
                          {section.items.map((item, itemIndex) => (
                            <li key={itemIndex} className="pl-3 leading-relaxed">
                              {item}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}







