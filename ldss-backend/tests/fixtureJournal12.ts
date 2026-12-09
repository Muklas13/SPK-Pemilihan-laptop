import type { LaptopAlternative, PairComparisonInput } from "../src/lib/decisionEngine";

export const AUDIT_AHP_PAIRS: PairComparisonInput[] = [
  { criterionI: "C1", criterionJ: "C2", value: 1 / 3 },
  { criterionI: "C1", criterionJ: "C3", value: 1 / 4 },
  { criterionI: "C1", criterionJ: "C4", value: 2 },
  { criterionI: "C1", criterionJ: "C5", value: 1 / 2 },
  { criterionI: "C1", criterionJ: "C6", value: 2 },
  { criterionI: "C2", criterionJ: "C3", value: 1 },
  { criterionI: "C2", criterionJ: "C4", value: 4 },
  { criterionI: "C2", criterionJ: "C5", value: 2 },
  { criterionI: "C2", criterionJ: "C6", value: 3 },
  { criterionI: "C3", criterionJ: "C4", value: 4 },
  { criterionI: "C3", criterionJ: "C5", value: 2 },
  { criterionI: "C3", criterionJ: "C6", value: 3 },
  { criterionI: "C4", criterionJ: "C5", value: 1 / 3 },
  { criterionI: "C4", criterionJ: "C6", value: 1 },
  { criterionI: "C5", criterionJ: "C6", value: 2 },
];

export const FIXTURE_LAPTOPS_12: LaptopAlternative[] = [
  {
    laptopId: "A1",
    model: "ASUS Vivobook 14 M1405YA",
    active: true,
    rawValues: { C1: 8599000, C2: 16, C3: 3, C4: 3, C5: 2, C6: 42 },
  },
  {
    laptopId: "A2",
    model: "Acer Aspire 5 A514-54",
    active: true,
    rawValues: { C1: 8199000, C2: 8, C3: 3, C4: 3, C5: 3, C6: 48 },
  },
  {
    laptopId: "A3",
    model: "Lenovo IdeaPad Slim 3 14IAH8",
    active: true,
    rawValues: { C1: 9299000, C2: 16, C3: 4, C4: 4, C5: 1, C6: 47 },
  },
  {
    laptopId: "A4",
    model: "HP 14s-dq5127TU",
    active: true,
    rawValues: { C1: 8799000, C2: 8, C3: 3, C4: 3, C5: 3, C6: 41 },
  },
  {
    laptopId: "A5",
    model: "ASUS ExpertBook B1 B1402",
    active: true,
    rawValues: { C1: 8299000, C2: 8, C3: 2, C4: 3, C5: 1, C6: 42 },
  },
  {
    laptopId: "A6",
    model: "MSI Modern 14 C12M",
    active: true,
    rawValues: { C1: 10299000, C2: 32, C3: 3, C4: 3, C5: 3, C6: 39 },
  },
  {
    laptopId: "A7",
    model: "Dell Inspiron 14 5425",
    active: true,
    rawValues: { C1: 10299000, C2: 16, C3: 3, C4: 4, C5: 3, C6: 54 },
  },
  {
    laptopId: "A8",
    model: "Lenovo V14 G4",
    active: true,
    rawValues: { C1: 8499000, C2: 8, C3: 3, C4: 3, C5: 2, C6: 45 },
  },
  {
    laptopId: "A9",
    model: "ASUS Vivobook Go 14",
    active: true,
    rawValues: { C1: 8099000, C2: 8, C3: 3, C4: 3, C5: 2, C6: 42 },
  },
  {
    laptopId: "A10",
    model: "Acer Swift Go 14",
    active: true,
    rawValues: { C1: 11999000, C2: 16, C3: 4, C4: 4, C5: 3, C6: 50 },
  },
  {
    laptopId: "A11",
    model: "Lenovo IdeaPad Flex 5",
    active: true,
    rawValues: { C1: 10899000, C2: 32, C3: 4, C4: 3, C5: 3, C6: 52 },
  },
  {
    laptopId: "A12",
    model: "HP Pavilion Aero 13",
    active: true,
    rawValues: { C1: 11799000, C2: 16, C3: 5, C4: 4, C5: 4, C6: 43 },
  },
];
