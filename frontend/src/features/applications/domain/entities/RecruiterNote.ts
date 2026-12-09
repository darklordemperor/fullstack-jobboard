export interface RecruiterNote {
  id: number;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface RecruiterNotePage {
  items: RecruiterNote[];
  pagination: {
    currentPage: number;
    perPage: number;
    lastPage: number;
    total: number;
  };
}
