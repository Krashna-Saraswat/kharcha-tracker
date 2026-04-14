export type Settlement = {
  id: string;
  source: string;         // "zomato" | "swiggy"
  sourceLabel: string;    // "Zomato" | "Swiggy"
  fromDate: string;       // "DD MMM YYYY"
  toDate: string;         // "DD MMM YYYY"
  receivedAmount: number;
  totalSales: number;     // computed server-side from daily income entries
  cut: number;            // totalSales - receivedAmount
};
