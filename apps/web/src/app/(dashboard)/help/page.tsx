'use client';

import React, { useState, useMemo } from 'react';
import { Header } from '@/components/layout/header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Search, BookOpen, HelpCircle, FileText, Video, Mail, ExternalLink } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { knowledgeBaseArticles } from '@/components/help/knowledge-base-articles';
import { ArticleCard } from '@/components/help/article-card';
import { ArticleViewer } from '@/components/help/article-viewer';
import { CategoryFilters } from '@/components/help/category-filters';
import { FAQSection } from '@/components/help/faq-section';
import { faqData } from '@/components/help/faq-data';
import { guides } from '@/components/help/guides-data';

export default function HelpPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedArticle, setSelectedArticle] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Filter articles and FAQs based on search
  const filteredArticles = useMemo(() => {
    if (!searchQuery) return knowledgeBaseArticles;
    const query = searchQuery.toLowerCase();
    return knowledgeBaseArticles.filter(
      (article) =>
        article.title.toLowerCase().includes(query) ||
        article.description.toLowerCase().includes(query) ||
        article.category.toLowerCase().includes(query)
    );
  }, [searchQuery]);

  // Get all unique categories
  const allCategories = useMemo(() => {
    const categories = new Set(knowledgeBaseArticles.map((a) => a.category));
    return ['All', ...Array.from(categories).sort()];
  }, []);

  // Filter articles by selected category
  const filteredByCategory = useMemo(() => {
    if (selectedCategory === 'All') return filteredArticles;
    return filteredArticles.filter((article) => article.category === selectedCategory);
  }, [filteredArticles, selectedCategory]);

  const filteredFAQs = useMemo(() => {
    if (!searchQuery) return faqData;
    const query = searchQuery.toLowerCase();
    return faqData.map((category) => ({
      ...category,
      questions: category.questions.filter(
        (q) =>
          q.question.toLowerCase().includes(query) ||
          q.answer.toLowerCase().includes(query)
      ),
    })).filter((category) => category.questions.length > 0);
  }, [searchQuery]);

  const selectedArticleData = knowledgeBaseArticles.find((a) => a.id === selectedArticle);

  return (
    <>
      <Header
        title="Help & Support"
        description="Find answers, guides, and tutorials to help you get the most out of VIZIQO"
      />
      <div className="p-6 space-y-6">
        {/* Search Bar */}
        <Card>
          <CardContent className="pt-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5" />
              <Input
                placeholder="Search for help articles, FAQs, or guides..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 h-12 text-base"
                icon={null}
              />
            </div>
          </CardContent>
        </Card>

        {/* Main Content Tabs */}
        <Tabs defaultValue="knowledge-base" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="knowledge-base" className="gap-2">
              <BookOpen className="w-4 h-4" />
              Knowledge Base
            </TabsTrigger>
            <TabsTrigger value="faq" className="gap-2">
              <HelpCircle className="w-4 h-4" />
              FAQ
            </TabsTrigger>
            <TabsTrigger value="guides" className="gap-2">
              <FileText className="w-4 h-4" />
              Guides
            </TabsTrigger>
            <TabsTrigger value="videos" className="gap-2">
              <Video className="w-4 h-4" />
              Videos
            </TabsTrigger>
          </TabsList>

          {/* Knowledge Base Tab */}
          <TabsContent value="knowledge-base" className="space-y-6">
            {!selectedArticleData && (
              <CategoryFilters
                categories={allCategories}
                selectedCategory={selectedCategory}
                onCategoryChange={setSelectedCategory}
                articles={knowledgeBaseArticles}
              />
            )}
            {selectedArticleData ? (
              <ArticleViewer
                article={selectedArticleData}
                onBack={() => setSelectedArticle(null)}
              />
            ) : (
              <div className="space-y-6">
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredByCategory.map((article) => (
                    <ArticleCard
                      key={article.id}
                      article={article}
                      onClick={() => setSelectedArticle(article.id)}
                    />
                  ))}
                </div>
                {filteredByCategory.length === 0 && (
                  <Card>
                    <CardContent className="pt-6 text-center text-muted-foreground">
                      {searchQuery
                        ? 'No articles found matching your search.'
                        : `No articles found in ${selectedCategory} category.`}
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </TabsContent>

          {/* FAQ Tab */}
          <TabsContent value="faq" className="space-y-6">
            <FAQSection faqs={filteredFAQs} />
          </TabsContent>

          {/* Guides Tab */}
          <TabsContent value="guides" className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              {guides.map((guide) => (
                <Card key={guide.id}>
                  <CardHeader>
                    <CardTitle>{guide.title}</CardTitle>
                    <CardDescription>
                      Estimated time: {guide.estimatedTime}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {guide.steps.map((step) => (
                        <div key={step.step} className="flex gap-4">
                          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold">
                            {step.step}
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium">{step.title}</h4>
                            <p className="text-sm text-muted-foreground">{step.description}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Videos Tab */}
          <TabsContent value="videos" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Video Tutorials</CardTitle>
                <CardDescription>
                  Step-by-step video guides to help you master VIZIQO
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {[
                    { title: 'Getting Started', duration: '5:30', comingSoon: false },
                    { title: 'Creating Your First Campaign', duration: '8:15', comingSoon: false },
                    { title: 'Importing Contacts', duration: '4:20', comingSoon: false },
                    { title: 'Email Authentication Setup', duration: '6:45', comingSoon: true },
                    { title: 'Using Templates', duration: '7:10', comingSoon: true },
                    { title: 'Understanding Analytics', duration: '5:50', comingSoon: true },
                  ].map((video, index) => (
                    <Card key={index} className="relative">
                      <CardHeader>
                        <div className="aspect-video bg-muted rounded-lg flex items-center justify-center mb-4">
                          <Video className="w-12 h-12 text-muted-foreground" />
                        </div>
                        <CardTitle className="text-base">{video.title}</CardTitle>
                        <CardDescription>{video.duration}</CardDescription>
                      </CardHeader>
                      <CardContent>
                        {video.comingSoon ? (
                          <Button variant="outline" className="w-full" disabled>
                            Coming Soon
                          </Button>
                        ) : (
                          <Button variant="outline" className="w-full gap-2" disabled>
                            <Video className="w-4 h-4" />
                            Watch Now
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Contact Support */}
        <Card className="bg-gradient-to-br from-primary/10 via-purple-500/10 to-cyan-500/10 border-primary/20">
          <CardHeader>
            <CardTitle>Still Need Help?</CardTitle>
            <CardDescription>
              Can't find what you're looking for? Our support team is here to help.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row gap-4">
              <Button variant="default" className="gap-2" onClick={() => router.push('/settings')}>
                <Mail className="w-4 h-4" />
                Contact Support
              </Button>
              <Button variant="outline" className="gap-2">
                <ExternalLink className="w-4 h-4" />
                Visit Documentation
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
