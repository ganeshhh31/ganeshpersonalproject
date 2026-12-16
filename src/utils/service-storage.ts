export interface ServiceRecord {
  id: string;
  name: string;
  price: number;
}

export const DEFAULT_SERVICES: ServiceRecord[] = [
  { id: "1", name: "Hair Cut", price: 150 },
  { id: "2", name: "Beard", price: 80 },
  { id: "3", name: "Facial", price: 500 },
  { id: "4", name: "Bleach", price: 300 },
  { id: "5", name: "Hair Treatment", price: 700 },
  { id: "6", name: "Hair Color", price: 600 },
  { id: "7", name: "Head Massage", price: 200 },
];

export const normalizeStoredServices = (value: unknown): ServiceRecord[] => {
  if (!Array.isArray(value)) {
    throw new Error("Stored services must be an array.");
  }

  return value.map((service: unknown, index: number) => {
    if (typeof service === "string") {
      const defaultService = DEFAULT_SERVICES.find(
        (candidate) => candidate.name === service,
      );
      return {
        id: `legacy-service-${index}`,
        name: service,
        price: defaultService?.price ?? 100,
      };
    }

    if (
      typeof service !== "object" ||
      service === null ||
      Array.isArray(service)
    ) {
      throw new Error("Stored services must be names or service records.");
    }

    const record = service as Partial<ServiceRecord>;
    if (typeof record.name !== "string") {
      throw new Error("Stored service record is missing its name.");
    }

    return {
      id:
        typeof record.id === "string" && record.id
          ? record.id
          : `service-${Date.now()}-${index}`,
      name: record.name,
      price: record.price || 100,
    };
  });
};
