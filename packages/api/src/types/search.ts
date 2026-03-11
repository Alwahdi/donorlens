export type SearchEntityType = 'contacts' | 'campaigns' | 'donations';

export interface SearchResultItem {
  id: string;
  type: SearchEntityType;
  title: string;
  subtitle: string;
  url: string;
  rank: number;
}

export interface FullTextSearchResult {
  contacts: SearchResultItem[];
  campaigns: SearchResultItem[];
  donations: SearchResultItem[];
}

export interface SearchParams {
  q: string;
  types?: SearchEntityType[];
  limit?: number;
}
