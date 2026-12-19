// ai/dashboard-tools.ts (COMPLETE FILE)
import { tool, type ToolSet } from 'ai';
import { z } from 'zod';
import { normalizeBalanceSheetInput } from '@/utils/normalizeBalanceSheetInput';

export const dashboardTools = {
  showBarChart: tool({
    description: 'Display a bar chart for comparing values across categories',
    inputSchema: z.object({
      title: z.string().describe('Chart title'),
      unit: z.string().describe('Unit of measurement (e.g., "millions", "billions USD", "percent", "sq km")'),
      items: z.array(z.object({
        label: z.string().describe('Category label'),
        value: z.number().describe('Numeric value'),
      })).describe('Data points'),
    }),
    execute: async function ({ title, unit, items }) {
      return { chartType: 'bar', title, unit, data: items };
    },
  }),
  
  showLineChart: tool({
    description: 'Display a line chart for trends over time. For stocks use title like "Apple (AAPL) Stock Price" with unit "USD" and chronological year labels.',
    inputSchema: z.object({
      title: z.string().describe('Chart title — for stocks include ticker in parentheses, e.g. "Apple (AAPL) Stock Price"'),
      unit: z.string().describe('Unit of measurement (e.g., "USD", "billions USD", "percent growth", "users")'),
      items: z.array(z.object({
        label: z.string().describe('X-axis label (year, month, date)'),
        value: z.number().describe('Y-axis value'),
      })).describe('Data points in order'),
    }),
    execute: async function ({ title, unit, items }) {
      return { chartType: 'line', title, unit, data: items };
    },
  }),
  
  showPieChart: tool({
    description: 'Display a pie chart for showing proportions and percentages of a whole',
    inputSchema: z.object({
      title: z.string().describe('Chart title'),
      unit: z.string().describe('Unit of measurement'),
      items: z.array(z.object({
        label: z.string().describe('Segment label'),
        value: z.number().describe('Segment value'),
      })).describe('Data segments'),
    }),
    execute: async function ({ title, unit, items }) {
      return { chartType: 'pie', title, unit, data: items };
    },
  }),
  
  showAreaChart: tool({
    description: 'Display an area chart for showing cumulative trends or volume over time',
    inputSchema: z.object({
      title: z.string().describe('Chart title'),
      unit: z.string().describe('Unit of measurement'),
      items: z.array(z.object({
        label: z.string().describe('X-axis label'),
        value: z.number().describe('Y-axis value'),
      })).describe('Data points'),
    }),
    execute: async function ({ title, unit, items }) {
      return { chartType: 'area', title, unit, data: items };
    },
  }),
  
  showComparison: tool({
    description: 'Display a comparison table with multiple metrics side by side',
    inputSchema: z.object({
      title: z.string().describe('Title of the comparison'),
      items: z.array(z.object({
        name: z.string().describe('Entity name'),
        metrics: z.record(z.string(), z.union([z.number(), z.string()])).describe('Key-value pairs of metrics'),
      })).describe('Items to compare'),
    }),
    execute: async function ({ title, items }) {
      return { title, items };
    },
  }),

  showStats: tool({
    description: 'Display key statistics or metrics in a card layout',
    inputSchema: z.object({
      title: z.string().describe('Title for the stats section'),
      stats: z.array(z.object({
        label: z.string().describe('Stat label'),
        value: z.string().describe('Stat value'),
        change: z.string().optional().describe('Change indicator (e.g., "+5%")'),
      })).describe('Statistics to display'),
    }),
    execute: async function ({ title, stats }) {
      return { title, stats };
    },
  }),
  
  showBalanceSheet: tool({
    description: `
    Display a financial balance sheet. 
    IMPORTANT: Format all tool inputs as follows:
    assets: {
      current: [{ label: "Cash", value: 1000 }],
      nonCurrent: [{ label: "Property", value: 4000 }]
    },
    liabilities: {
      current: [{ label: "Accounts Payable", value: 500 }],
      nonCurrent: [{ label: "Long-term Debt", value: 1200 }]
    },
    equity: [{ label: "Shareholders' Equity", value: 3300 }]
    DO NOT use arrays for assets or liabilities directly. Always use an object with current/nonCurrent keys even if some are empty.
  `,
    inputSchema: z.object({
      title: z.string().describe('Balance sheet title (e.g., "Apple Inc. Balance Sheet Q4 2024")'),
      period: z.string().describe('Period (e.g., "Q4 2024", "FY 2023")'),
      currency: z.string().describe('Currency (e.g., "USD", "EUR")'),
      assets: z.object({
        current: z.array(z.object({
          label: z.string().describe('Asset name (e.g., "Cash and equivalents")'),
          value: z.number().describe('Value in specified currency'),
        })).describe('Current assets'),
        nonCurrent: z.array(z.object({
          label: z.string().describe('Asset name (e.g., "Property, plant and equipment")'),
          value: z.number().describe('Value in specified currency'),
        })).describe('Non-current assets'),
      }).describe('Assets breakdown'),
      liabilities: z.object({
        current: z.array(z.object({
          label: z.string().describe('Liability name (e.g., "Accounts payable")'),
          value: z.number().describe('Value in specified currency'),
        })).describe('Current liabilities'),
        nonCurrent: z.array(z.object({
          label: z.string().describe('Liability name (e.g., "Long-term debt")'),
          value: z.number().describe('Value in specified currency'),
        })).describe('Non-current liabilities'),
      }).describe('Liabilities breakdown'),
      equity: z.array(z.object({
        label: z.string().describe('Equity item (e.g., "Common stock", "Retained earnings")'),
        value: z.number().describe('Value in specified currency'),
      })).describe('Shareholders equity'),
    }),
    execute: async function (input) {
      // Always normalize the input (fix Gemini array-outputs)
      const { title, period, currency, equity } = input;
      const { assets, liabilities } = normalizeBalanceSheetInput(input);
      return { title, period, currency, assets, liabilities, equity };
    },
  
  }),
  
  showPropertyPortfolio: tool({
    description: 'Display a detailed property portfolio dashboard showing property information, owner details, valuation, and metrics. Use for real estate portfolio management.',
    inputSchema: z.object({
      properties: z.array(z.object({
        id: z.string().describe('Property ID'),
        ownerName: z.string().describe('Property owner name'),
        address: z.string().describe('Full property address'),
        propertyType: z.string().describe('Type: Residential, Commercial, Industrial, Land'),
        purchaseDate: z.string().describe('Date purchased (YYYY-MM-DD)'),
        purchasePrice: z.number().describe('Original purchase price'),
        currentValue: z.number().describe('Current market value'),
        bedrooms: z.number().optional().describe('Number of bedrooms (for residential)'),
        bathrooms: z.number().optional().describe('Number of bathrooms (for residential)'),
        squareFeet: z.number().describe('Property size in square feet'),
        yearBuilt: z.number().describe('Year the property was built'),
        status: z.string().describe('Status: Active, Rented, For Sale, Sold'),
        rentalIncome: z.number().optional().describe('Monthly rental income (if applicable)'),
      })).describe('Array of properties in the portfolio'),
    }),
    execute: async function ({ properties }) {
      return { properties };
    },
  }),
} satisfies ToolSet;
