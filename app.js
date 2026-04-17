const csvInput = document.getElementById("csvFile");
const snapshotYearInput = document.getElementById("snapshotYear");
const statusText = document.getElementById("statusText");

const kpiGrid = document.getElementById("kpiGrid");
const attritionBreakdown = document.getElementById("attritionBreakdown");
const departmentStrength = document.getElementById("departmentStrength");
const salaryAnalysis = document.getElementById("salaryAnalysis");
const experiencePerformance = document.getElementById("experiencePerformance");
const hiringTrends = document.getElementById("hiringTrends");

let currentRows = [];
let currentSchema = null;

csvInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) {
    return;
  }

  statusText.textContent = `Loading ${file.name}...`;
  const text = await file.text();

  try {
    currentRows = parseCsv(text);
    currentSchema = inferSchema(currentRows);
    renderDashboard(currentRows, currentSchema);
    statusText.textContent = `Loaded ${file.name} with ${currentRows.length} employee records.`;
  } catch (error) {
    currentRows = [];
    currentSchema = null;
    resetDashboard();
    statusText.textContent = error.message;
  }
});

snapshotYearInput.addEventListener("input", () => {
  if (currentRows.length && currentSchema) {
    renderHiringTrends(currentRows, currentSchema);
  }
});

function parseCsv(text) {
  const rows = [];
  const lines = [];
  let current = "";
  let line = [];
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const nextChar = text[index + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        current += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      line.push(current);
      current = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && nextChar === "\n") {
        index += 1;
      }
      line.push(current);
      if (line.some((cell) => cell.trim() !== "")) {
        lines.push(line);
      }
      line = [];
      current = "";
    } else {
      current += char;
    }
  }

  if (current.length || line.length) {
    line.push(current);
    lines.push(line);
  }

  const headers = lines.shift()?.map((header) => header.trim()) || [];
  for (const cells of lines) {
    const record = {};
    headers.forEach((header, idx) => {
      record[header] = (cells[idx] || "").trim();
    });
    rows.push(record);
  }
  return rows;
}

function inferSchema(rows) {
  if (!rows.length) {
    throw new Error("The CSV is empty.");
  }

  const headers = Object.keys(rows[0]);

  return {
    employeeId: pickColumn(headers, ["EmployeeNumber", "Employee ID", "EmpID", "EmployeeId", "ID"]),
    attrition: pickColumn(headers, ["Attrition", "Status", "EmploymentStatus", "ExitStatus", "LeftCompany"]),
    department: pickColumn(headers, ["Department", "BusinessUnit", "Function", "Team", "Division"]),
    salary: pickColumn(headers, ["MonthlyIncome", "Salary", "Monthly Salary", "Income", "Compensation", "Pay"]),
    experience: pickColumn(headers, ["TotalWorkingYears", "Experience", "YearsExperience", "Total Experience", "WorkExperience"]),
    performance: pickColumn(headers, ["PerformanceRating", "Performance Score", "Performance", "Rating", "AppraisalRating"]),
    yearsAtCompany: pickColumn(headers, ["YearsAtCompany", "Tenure", "YearsInCompany", "CompanyTenure"]),
    hireDate: pickColumn(headers, ["HireDate", "DateOfHire", "JoiningDate", "JoinDate", "StartDate", "Date Hired"])
  };
}

function renderDashboard(rows, schema) {
  renderKpis(rows, schema);
  renderAttrition(rows, schema);
  renderDepartmentStrength(rows, schema);
  renderSalaryAnalysis(rows, schema);
  renderExperiencePerformance(rows, schema);
  renderHiringTrends(rows, schema);
}

function resetDashboard() {
  kpiGrid.innerHTML = "";
  attritionBreakdown.className = "stacked-list empty-state";
  departmentStrength.className = "bar-list empty-state";
  salaryAnalysis.className = "bar-list empty-state";
  experiencePerformance.className = "scatter-view empty-state";
  hiringTrends.className = "bar-list empty-state";

  attritionBreakdown.textContent = "Upload a CSV to populate this view.";
  departmentStrength.textContent = "Upload a CSV to populate this view.";
  salaryAnalysis.textContent = "Upload a CSV to populate this view.";
  experiencePerformance.textContent = "Upload a CSV to populate this view.";
  hiringTrends.textContent = "Upload a CSV to populate this view.";
}

function renderKpis(rows, schema) {
  const employees = rows.length;
  const attritionCount = schema.attrition
    ? countWhere(rows, (row) => isAttritionPositive(row[schema.attrition]))
    : 0;
  const attritionRate = schema.attrition ? `${percentage(attritionCount, employees)}%` : "N/A";
  const avgIncome = schema.salary
    ? currencyFormat(average(rows.map((row) => numericCell(row[schema.salary]))))
    : "N/A";
  const avgExperience = schema.experience
    ? `${average(rows.map((row) => numericCell(row[schema.experience]))).toFixed(1)} yrs`
    : "N/A";

  const cards = [
    ["Employees", numberFormat(employees)],
    ["Attrition Rate", attritionRate],
    ["Avg Salary", avgIncome],
    ["Avg Experience", avgExperience]
  ];

  kpiGrid.innerHTML = cards.map(([label, value]) => `
    <article class="kpi-card">
      <span class="kpi-label">${label}</span>
      <strong class="kpi-value">${value}</strong>
    </article>
  `).join("");
}

function renderAttrition(rows, schema) {
  if (!schema.attrition || !schema.department) {
    setUnavailable(
      attritionBreakdown,
      "This file does not include both attrition and department fields, so attrition breakdown is unavailable."
    );
    return;
  }

  const byDepartment = groupBy(rows, schema.department);
  attritionBreakdown.className = "stacked-list";
  attritionBreakdown.innerHTML = Object.entries(byDepartment)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([department, employees]) => {
      const attrition = countWhere(employees, (row) => isAttritionPositive(row[schema.attrition]));
      const retention = employees.length - attrition;
      return `
        <div class="attrition-row">
          <div class="metric-head">
            <span class="metric-label">${department}</span>
            <span class="metric-value">${percentage(attrition, employees.length)}% attrition</span>
          </div>
          <div class="attrition-bars">
            <div class="mini-stat">
              <span>Stayed</span>
              <strong>${numberFormat(retention)}</strong>
            </div>
            <div class="mini-stat">
              <span>Left</span>
              <strong>${numberFormat(attrition)}</strong>
            </div>
          </div>
        </div>
      `;
    }).join("");
}

function renderDepartmentStrength(rows, schema) {
  if (!schema.department) {
    setUnavailable(
      departmentStrength,
      "This file does not include a department-like field, so department strength is unavailable."
    );
    return;
  }

  const grouped = Object.entries(groupBy(rows, schema.department))
    .map(([department, employees]) => ({
      department,
      count: employees.length
    }))
    .sort((a, b) => b.count - a.count);

  renderBarList(
    departmentStrength,
    grouped.map((item) => ({
      label: item.department,
      valueText: `${numberFormat(item.count)} employees`,
      fill: item.count
    }))
  );
}

function renderSalaryAnalysis(rows, schema) {
  if (!schema.department || !schema.salary) {
    setUnavailable(
      salaryAnalysis,
      "This file needs both department and salary fields to generate salary analysis."
    );
    return;
  }

  const grouped = Object.entries(groupBy(rows, schema.department))
    .map(([department, employees]) => ({
      department,
      avgIncome: average(employees.map((row) => numericCell(row[schema.salary])))
    }))
    .sort((a, b) => b.avgIncome - a.avgIncome);

  renderBarList(
    salaryAnalysis,
    grouped.map((item) => ({
      label: item.department,
      valueText: currencyFormat(item.avgIncome),
      fill: item.avgIncome
    }))
  );
}

function renderExperiencePerformance(rows, schema) {
  if (!schema.experience || !schema.performance) {
    setUnavailable(
      experiencePerformance,
      "This file needs both experience and performance fields to compare experience vs performance."
    );
    return;
  }

  const grouped = Object.entries(groupBy(rows, schema.performance))
    .map(([rating, employees]) => ({
      rating,
      avgExperience: average(employees.map((row) => numericCell(row[schema.experience]))),
      count: employees.length
    }))
    .sort((a, b) => numericCell(a.rating) - numericCell(b.rating));

  const maxExperience = Math.max(...grouped.map((item) => item.avgExperience), 1);
  experiencePerformance.className = "scatter-view";

  const dots = grouped.map((item) => {
    const x = normalizedXPosition(item.rating, grouped);
    const y = (item.avgExperience / maxExperience) * 100;
    return `
      <div
        class="dot"
        data-rating="${item.rating}"
        style="left:${x}%; bottom:${y}%"
        title="Rating ${item.rating}: ${item.avgExperience.toFixed(1)} years avg experience across ${item.count} employees"
      ></div>
    `;
  }).join("");

  const legend = grouped.map((item) => `
    <span class="legend-item">
      <span class="legend-swatch" style="${legendColor(item.rating)}"></span>
      Rating ${item.rating}: ${item.avgExperience.toFixed(1)} yrs avg
    </span>
  `).join("");

  experiencePerformance.innerHTML = `
    <div class="scatter-stage">
      ${dots}
    </div>
    <span class="axis-label axis-y">Avg total working years</span>
    <span class="axis-label axis-x">Performance rating</span>
    <div class="legend">${legend}</div>
  `;
}

function renderHiringTrends(rows, schema) {
  const snapshotYear = numberValue(snapshotYearInput.value) || new Date().getFullYear();
  const grouped = {};

  if (schema.hireDate) {
    rows.forEach((row) => {
      const year = parseYearFromDate(row[schema.hireDate]);
      if (year) {
        grouped[year] = (grouped[year] || 0) + 1;
      }
    });
  } else if (schema.yearsAtCompany) {
    rows.forEach((row) => {
      const estimatedHireYear = snapshotYear - numericCell(row[schema.yearsAtCompany]);
      grouped[estimatedHireYear] = (grouped[estimatedHireYear] || 0) + 1;
    });
  } else {
    setUnavailable(
      hiringTrends,
      "This file does not include a hire date or tenure field, so hiring trends are unavailable."
    );
    return;
  }

  const cohorts = Object.entries(grouped)
    .map(([year, count]) => ({ year: Number(year), count }))
    .sort((a, b) => a.year - b.year)
    .filter((item) => Number.isFinite(item.year))
    .slice(-12);

  if (!cohorts.length) {
    setUnavailable(
      hiringTrends,
      "A hire date field was found, but no valid years could be parsed from it."
    );
    return;
  }

  renderBarList(
    hiringTrends,
    cohorts.map((item) => ({
      label: String(item.year),
      valueText: `${numberFormat(item.count)} estimated hires`,
      fill: item.count
    }))
  );
}

function renderBarList(container, items) {
  if (!items.length) {
    setUnavailable(container, "No data is available for this section.");
    return;
  }

  container.className = "bar-list";
  const maxValue = Math.max(...items.map((item) => item.fill), 1);
  container.innerHTML = items.map((item) => `
    <div class="metric-row">
      <div class="metric-head">
        <span class="metric-label">${item.label}</span>
        <span class="metric-value">${item.valueText}</span>
      </div>
      <div class="metric-bar-track">
        <div class="metric-bar-fill" style="width:${(item.fill / maxValue) * 100}%"></div>
      </div>
    </div>
  `).join("");
}

function groupBy(rows, key) {
  return rows.reduce((accumulator, row) => {
    const value = row[key] || "Unknown";
    if (!accumulator[value]) {
      accumulator[value] = [];
    }
    accumulator[value].push(row);
    return accumulator;
  }, {});
}

function countWhere(rows, predicate) {
  return rows.reduce((count, row) => count + (predicate(row) ? 1 : 0), 0);
}

function pickColumn(headers, candidates) {
  const normalizedHeaders = headers.map((header) => ({
    original: header,
    normalized: normalizeHeader(header)
  }));

  for (const candidate of candidates) {
    const target = normalizeHeader(candidate);
    const exact = normalizedHeaders.find((header) => header.normalized === target);
    if (exact) {
      return exact.original;
    }
  }

  for (const candidate of candidates) {
    const target = normalizeHeader(candidate);
    const fuzzy = normalizedHeaders.find((header) => header.normalized.includes(target) || target.includes(header.normalized));
    if (fuzzy) {
      return fuzzy.original;
    }
  }

  return null;
}

function normalizeHeader(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function average(numbers) {
  const valid = numbers.filter((value) => Number.isFinite(value));
  if (!valid.length) {
    return 0;
  }
  return valid.reduce((sum, value) => sum + value, 0) / valid.length;
}

function numberValue(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function numericCell(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  const sanitized = String(value || "").replace(/[$,%\s]/g, "").replace(/,/g, "");
  const parsed = Number(sanitized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function percentage(value, total) {
  if (!total) {
    return "0.0";
  }
  return ((value / total) * 100).toFixed(1);
}

function currencyFormat(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(value);
}

function numberFormat(value) {
  return new Intl.NumberFormat("en-US").format(value);
}

function isAttritionPositive(value) {
  const normalized = String(value || "").trim().toLowerCase();
  return ["yes", "y", "true", "1", "left", "exited", "terminated", "inactive"].includes(normalized);
}

function parseYearFromDate(value) {
  const raw = String(value || "").trim();
  if (!raw) {
    return null;
  }

  const direct = new Date(raw);
  if (!Number.isNaN(direct.getTime())) {
    return direct.getFullYear();
  }

  const match = raw.match(/(19|20)\d{2}/);
  return match ? Number(match[0]) : null;
}

function normalizedXPosition(rating, grouped) {
  const numericRatings = grouped.map((item) => numericCell(item.rating)).filter((value) => Number.isFinite(value) && value > 0);
  const numericRating = numericCell(rating);

  if (numericRatings.length) {
    const maxRating = Math.max(...numericRatings, 1);
    return (numericRating / maxRating) * 100;
  }

  const index = grouped.findIndex((item) => item.rating === rating);
  return ((index + 1) / Math.max(grouped.length, 1)) * 100;
}

function setUnavailable(container, message) {
  const baseClass = container.id === "experiencePerformance" ? "scatter-view" : "bar-list";
  container.className = `${baseClass} empty-state`;
  container.textContent = message;
}

function legendColor(rating) {
  if (Number(rating) === 4) {
    return "background: rgba(15, 118, 110, 0.9)";
  }
  if (Number(rating) === 3) {
    return "background: rgba(59, 130, 246, 0.9)";
  }
  return "background: rgba(180, 83, 9, 0.82)";
}
