export type IncomeCategory = {
  id: string;
  label: string;
};

export const INCOME_CATEGORIES: IncomeCategory[] = [
  { id: "salary", label: "Salary" },
  { id: "freelance", label: "Freelance" },
  { id: "business", label: "Business" },
  { id: "rental", label: "Rental Income" },
  { id: "investment", label: "Investment Returns" },
  { id: "dividends", label: "Dividends" },
  { id: "bonus", label: "Bonus" },
  { id: "gift", label: "Gift / Allowance" },
  { id: "refund", label: "Refund" },
  { id: "other", label: "Other" },
];
