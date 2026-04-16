export type Expense = {
  id: string;
  categoryId: string;
  categoryLabel: string;
  amount: number;
  date: string; // "DD MMM YYYY"
  isCash: boolean;
};
