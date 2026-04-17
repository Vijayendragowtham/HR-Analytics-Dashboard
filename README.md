# HR Analytics Dashboard

This is a lightweight browser dashboard for HR datasets in CSV format.

Sample dataset:
- Kaggle: [IBM HR Analytics Employee Attrition & Performance](https://www.kaggle.com/datasets/pavansubhasht/ibm-hr-analytics-attrition-dataset)
- Common file: `WA_Fn-UseC_-HR-Employee-Attrition.csv`

## Included views

- Employee attrition rate
- Department strength
- Salary analysis by department
- Experience vs performance
- Estimated hiring trends

## Note about hiring trends

If the file contains a hire date-like column such as `HireDate`, `JoiningDate`, or `StartDate`, the dashboard uses that directly.

If not, but the file contains a tenure-like column such as `YearsAtCompany` or `Tenure`, the dashboard estimates hire year by:

`estimated hire year = snapshot year - YearsAtCompany`

If neither field exists, the hiring trend panel stays unavailable and explains why.

## How to use

1. Open [index.html](C:\Users\vijay\Documents\Codex\2026-04-17-hr-analytics-dashboard-role-fit-analyst\index.html) in a browser.
2. Upload any HR-related CSV using the file picker in the top-right card.
3. The dashboard will automatically try to match columns such as:

- Attrition: `Attrition`, `Status`, `EmploymentStatus`
- Department: `Department`, `BusinessUnit`, `Function`
- Salary: `MonthlyIncome`, `Salary`, `Income`
- Experience: `TotalWorkingYears`, `Experience`
- Performance: `PerformanceRating`, `Performance Score`, `Rating`
- Hiring: `HireDate`, `JoiningDate`, `StartDate`, `YearsAtCompany`, `Tenure`

## Files

- `index.html`: layout and dashboard structure
- `styles.css`: styling and responsive layout
- `app.js`: CSV parsing and metrics rendering
