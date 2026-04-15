export type IncomeCategory = {
  id: string;
  label: string;
};

export const INCOME_CATEGORIES: IncomeCategory[] = [
  { id: "zomato", label: "Zomato" },
  { id: "swiggy", label: "Swiggy" },
  { id: "cash", label: "Cash" },
  { id: "upi", label: "UPI" },
  { id: "extraCash", label: "Extra Cash" },
  { id: "extraUPI", label: "Extra UPI" }
];

/** Sources that support settlement tracking (online platforms with deductions) */
export const SETTLEMENT_SOURCES: IncomeCategory[] = [
  { id: "zomato", label: "Zomato" },
  { id: "swiggy", label: "Swiggy" },
];
