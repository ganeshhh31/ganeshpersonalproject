import en from "./en";
import mr from "./mr";
import hi from "./hi";

export const translations = {
  en,
  mr,
  hi,
};

export type Language = keyof typeof translations;
export type TranslationSet = typeof en;
export type TranslationKey = keyof TranslationSet;

export const languageOptions: { key: Language; label: string }[] = [
  { key: "en", label: en.languageEnglish },
  { key: "mr", label: mr.languageMarathi },
  { key: "hi", label: hi.languageHindi },
];

type BuiltInServiceNameKey =
  | "defaultServiceHairCut"
  | "defaultServiceBeard"
  | "defaultServiceFacial"
  | "defaultServiceBleach"
  | "defaultServiceHairTreatment"
  | "defaultServiceHairColor"
  | "defaultServiceHeadMassage";

const builtInServiceNameKeys: Record<string, BuiltInServiceNameKey> = {
  "Hair Cut": "defaultServiceHairCut",
  Beard: "defaultServiceBeard",
  Facial: "defaultServiceFacial",
  Bleach: "defaultServiceBleach",
  "Hair Treatment": "defaultServiceHairTreatment",
  "Hair Color": "defaultServiceHairColor",
  "Head Massage": "defaultServiceHeadMassage",
};

const expenseCategoryKeys = [
  "expenseCategoryRent",
  "expenseCategoryElectricity",
  "expenseCategoryProducts",
  "expenseCategorySalary",
  "expenseCategoryMaintenance",
  "expenseCategoryWater",
  "expenseCategoryInternet",
  "expenseCategoryTeaSnacks",
  "expenseCategoryOther",
] as const;

export const localizeBuiltInServiceName = (
  name: string,
  language: Language,
) => {
  const key = builtInServiceNameKeys[name];
  return key ? translations[language][key] : name;
};

export const localizeBuiltInExpenseCategory = (
  category: string,
  language: Language,
) => {
  const key = expenseCategoryKeys.find(
    (candidate) =>
      translations.en[candidate] === category ||
      translations.mr[candidate] === category,
  );
  return key ? translations[language][key] : category;
};

export type Translations = typeof en;
