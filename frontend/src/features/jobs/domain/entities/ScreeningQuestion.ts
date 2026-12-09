export interface ScreeningQuestion {
  prompt: string;
  required: boolean;
}

export interface ScreeningResponse extends ScreeningQuestion {
  answer: string | null;
}
