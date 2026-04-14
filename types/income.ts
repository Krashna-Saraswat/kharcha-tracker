export type Income = {
  id: string;
  categoryId: string;
  categoryLabel: string;
  amount: number;
  date: string; // "DD MMM YYYY"
  type: "daily" | "settlement";
};
