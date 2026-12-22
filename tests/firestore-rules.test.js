const { assertSucceeds, assertFails, initializeTestEnvironment } = require("@firebase/rules-unit-testing");
const fs = require("fs");

const PROJECT_ID = "pankaj-hair-salon-test";
const RULES = fs.readFileSync("firestore.rules", "utf8");

describe("Firestore Security Rules", () => {
  let testEnv;
  let owner, worker, stranger;
  const SALON_ID = "salon1";
  const WORKER_ID = "worker1";

  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules: RULES,
        host: "localhost",
        port: 8080
      },
      auth: {
        host: "localhost",
        port: 9099
      }
    });

    owner = testEnv.authenticatedContext("owner1");
    worker = testEnv.authenticatedContext(WORKER_ID);
    stranger = testEnv.authenticatedContext("stranger");
  });

  afterAll(async () => await testEnv.cleanup());
  beforeEach(async () => await testEnv.clearFirestore());

  // --- Setup helpers ---
  async function seedSalon(ctx = owner) {
    await ctx.withSecurityRulesDisabled(async (c) => {
      await c.firestore().doc(`salons/${SALON_ID}`).set({
        name: "Test Salon",
        email: "owner@test.com",
        currency: "INR",
        timezone: "Asia/Kolkata",
        ownerId: "owner1",
        settings: {
          theme: "system",
          language: "en",
          workingHours: { open: "09:00", close: "20:00", days: [1, 2, 3, 4, 5, 6] },
          ownerName: "Test Owner"
        },
        createdAt: new Date(),
        updatedAt: new Date()
      });
      await c.firestore().doc(`salons/${SALON_ID}/workers/${WORKER_ID}`).set({
        id: WORKER_ID,
        name: "Test Worker",
        active: true,
        role: "worker",
        createdAt: new Date()
      });
      await c.firestore().doc(`salons/${SALON_ID}/services/svc1`).set({
        id: "svc1",
        name: "Hair Cut",
        price: 15000,
        active: true,
        createdAt: new Date()
      });
    });
  }

  // --- TESTS ---
  test("Owner can create salon", async () => {
    await assertSucceeds(owner.firestore().doc("salons/newSalon").set({
      name: "New Salon", email: "o@t.com", currency: "INR",
      timezone: "Asia/Kolkata", ownerId: "owner1",
      settings: { theme: "system", language: "en", workingHours: {}, ownerName: "Owner" },
      createdAt: new Date(), updatedAt: new Date()
    }));
  });

  test("Stranger cannot read salon", async () => {
    await seedSalon();
    await assertFails(stranger.firestore().doc(`salons/${SALON_ID}`).get());
  });

  test("Worker can read salon", async () => {
    await seedSalon();
    await assertSucceeds(worker.firestore().doc(`salons/${SALON_ID}`).get());
  });

  test("Owner can update salon settings", async () => {
    await seedSalon();
    await assertSucceeds(owner.firestore().doc(`salons/${SALON_ID}`).update({
      settings: { theme: "dark", language: "mr", workingHours: { open: "09:00", close: "20:00", days: [1,2,3,4,5,6] }, ownerName: "Test Owner" },
      updatedAt: new Date()
    }));
  });

  test("Owner cannot change ownerId", async () => {
    await seedSalon();
    await assertFails(owner.firestore().doc(`salons/${SALON_ID}`).update({ ownerId: "hacker" }));
  });

  test("Owner cannot change currency", async () => {
    await seedSalon();
    await assertFails(owner.firestore().doc(`salons/${SALON_ID}`).update({ currency: "USD" }));
  });

  test("Owner can deactivate worker", async () => {
    await seedSalon();
    await assertSucceeds(owner.firestore().doc(`salons/${SALON_ID}/workers/${WORKER_ID}`).update({
      active: false, updatedAt: new Date()
    }));
  });

  test("Owner can reactivate worker", async () => {
    await seedSalon();
    await owner.firestore().doc(`salons/${SALON_ID}/workers/${WORKER_ID}`).update({ active: false });
    await assertSucceeds(owner.firestore().doc(`salons/${SALON_ID}/workers/${WORKER_ID}`).update({
      active: true, updatedAt: new Date()
    }));
  });

  test("Owner cannot deactivate themselves", async () => {
    await seedSalon();
    await assertFails(owner.firestore().doc(`salons/${SALON_ID}/workers/owner1`).update({
      active: false
    }));
  });

  test("Owner cannot delete themselves", async () => {
    await seedSalon();
    await assertFails(owner.firestore().doc(`salons/${SALON_ID}/workers/owner1`).delete());
  });

  test("Owner can delete other worker", async () => {
    await seedSalon();
    await assertSucceeds(owner.firestore().doc(`salons/${SALON_ID}/workers/${WORKER_ID}`).delete());
  });

  test("Worker cannot create worker", async () => {
    await seedSalon();
    await assertFails(worker.firestore().doc(`salons/${SALON_ID}/workers/newWorker`).set({
      id: "newWorker", name: "New", active: true, role: "worker", createdAt: new Date()
    }));
  });

  test("Owner can create service", async () => {
    await seedSalon();
    await assertSucceeds(owner.firestore().doc(`salons/${SALON_ID}/services/svc2`).set({
      id: "svc2", name: "Beard", price: 8000, active: true, createdAt: new Date()
    }));
  });

  test("Owner can deactivate service", async () => {
    await seedSalon();
    await assertSucceeds(owner.firestore().doc(`salons/${SALON_ID}/services/svc1`).update({
      active: false, updatedAt: new Date()
    }));
  });

  test("Owner can reactivate service", async () => {
    await seedSalon();
    await owner.firestore().doc(`salons/${SALON_ID}/services/svc1`).update({ active: false });
    await assertSucceeds(owner.firestore().doc(`salons/${SALON_ID}/services/svc1`).update({
      active: true, updatedAt: new Date()
    }));
  });

  test("Owner can delete service", async () => {
    await seedSalon();
    await assertSucceeds(owner.firestore().doc(`salons/${SALON_ID}/services/svc1`).delete());
  });

  test("Worker cannot create service", async () => {
    await seedSalon();
    await assertFails(worker.firestore().doc(`salons/${SALON_ID}/services/svc2`).set({
      id: "svc2", name: "Beard", price: 8000, active: true, createdAt: new Date()
    }));
  });

  test("Owner can create transaction", async () => {
    await seedSalon();
    await assertSucceeds(owner.firestore().doc(`salons/${SALON_ID}/transactions/tx1`).set({
      workerId: WORKER_ID, workerName: "Test Worker", serviceId: "svc1", serviceName: "Hair Cut",
      amount: 15000, paymentMode: "Cash", dateISO: "2026-01-01", time: "10:00", createdAt: new Date()
    }));
  });

  test("Worker can create transaction for themselves", async () => {
    await seedSalon();
    await assertSucceeds(worker.firestore().doc(`salons/${SALON_ID}/transactions/tx2`).set({
      workerId: WORKER_ID, workerName: "Test Worker", serviceId: "svc1", serviceName: "Hair Cut",
      amount: 15000, paymentMode: "UPI", dateISO: "2026-01-01", time: "11:00", createdAt: new Date()
    }));
  });

  test("Worker cannot create transaction for another worker", async () => {
    await seedSalon();
    await assertFails(worker.firestore().doc(`salons/${SALON_ID}/transactions/tx3`).set({
      workerId: "otherWorker", workerName: "Other", serviceId: "svc1", serviceName: "Hair Cut",
      amount: 15000, paymentMode: "Cash", dateISO: "2026-01-01", time: "10:00", createdAt: new Date()
    }));
  });

  test("Transaction rejected if worker inactive", async () => {
    await seedSalon();
    await owner.withSecurityRulesDisabled(async (c) => {
      await c.firestore().doc(`salons/${SALON_ID}/workers/${WORKER_ID}`).update({ active: false });
    });
    await assertFails(owner.firestore().doc(`salons/${SALON_ID}/transactions/tx4`).set({
      workerId: WORKER_ID, workerName: "Test Worker", serviceId: "svc1", serviceName: "Hair Cut",
      amount: 15000, paymentMode: "Cash", dateISO: "2026-01-01", time: "10:00", createdAt: new Date()
    }));
  });

  test("Transaction rejected if service inactive", async () => {
    await seedSalon();
    await owner.withSecurityRulesDisabled(async (c) => {
      await c.firestore().doc(`salons/${SALON_ID}/services/svc1`).update({ active: false });
    });
    await assertFails(owner.firestore().doc(`salons/${SALON_ID}/transactions/tx5`).set({
      workerId: WORKER_ID, workerName: "Test Worker", serviceId: "svc1", serviceName: "Hair Cut",
      amount: 15000, paymentMode: "Cash", dateISO: "2026-01-01", time: "10:00", createdAt: new Date()
    }));
  });

  test("Transaction rejected if amount <= 0", async () => {
    await seedSalon();
    await assertFails(owner.firestore().doc(`salons/${SALON_ID}/transactions/tx6`).set({
      workerId: WORKER_ID, workerName: "Test Worker", serviceId: "svc1", serviceName: "Hair Cut",
      amount: 0, paymentMode: "Cash", dateISO: "2026-01-01", time: "10:00", createdAt: new Date()
    }));
  });

  test("Transaction rejected if invalid paymentMode", async () => {
    await seedSalon();
    await assertFails(owner.firestore().doc(`salons/${SALON_ID}/transactions/tx7`).set({
      workerId: WORKER_ID, workerName: "Test Worker", serviceId: "svc1", serviceName: "Hair Cut",
      amount: 15000, paymentMode: "Crypto", dateISO: "2026-01-01", time: "10:00", createdAt: new Date()
    }));
  });

  test("Owner can create expense", async () => {
    await seedSalon();
    await assertSucceeds(owner.firestore().doc(`salons/${SALON_ID}/expenses/exp1`).set({
      amount: 500000, category: "Rent", dateISO: "2026-01-01", time: "10:00", createdAt: new Date()
    }));
  });

  test("Expense rejected if invalid category", async () => {
    await seedSalon();
    await assertFails(owner.firestore().doc(`salons/${SALON_ID}/expenses/exp2`).set({
      amount: 500000, category: "Invalid", dateISO: "2026-01-01", time: "10:00", createdAt: new Date()
    }));
  });

  test("Worker cannot create expense", async () => {
    await seedSalon();
    await assertFails(worker.firestore().doc(`salons/${SALON_ID}/expenses/exp3`).set({
      amount: 500000, category: "Rent", dateISO: "2026-01-01", time: "10:00", createdAt: new Date()
    }));
  });

  test("Reports are immutable after creation", async () => {
    await seedSalon();
    await assertSucceeds(owner.firestore().doc(`salons/${SALON_ID}/reports/r1`).set({
      dateISO: "2026-01-01", closedAt: "10:00", totalCollection: 15000, cashTotal: 15000, upiTotal: 0,
      totalExpenses: 0, profit: 15000, workerReport: [], serviceReport: [], expenses: [], createdAt: new Date()
    }));
    await assertFails(owner.firestore().doc(`salons/${SALON_ID}/reports/r1`).update({ profit: 0 }));
    await assertFails(owner.firestore().doc(`salons/${SALON_ID}/reports/r1`).delete());
  });

  test("Worker can read reports", async () => {
    await seedSalon();
    await owner.withSecurityRulesDisabled(async (c) => {
      await c.firestore().doc(`salons/${SALON_ID}/reports/r1`).set({
        dateISO: "2026-01-01", closedAt: "10:00", totalCollection: 15000, cashTotal: 15000, upiTotal: 0,
        totalExpenses: 0, profit: 15000, workerReport: [], serviceReport: [], expenses: [], createdAt: new Date()
      });
    });
    await assertSucceeds(worker.firestore().doc(`salons/${SALON_ID}/reports/r1`).get());
  });

  test("Settlements are immutable after creation", async () => {
    await seedSalon();
    await assertSucceeds(owner.firestore().doc(`salons/${SALON_ID}/settlements/s1`).set({
      workerId: WORKER_ID, workerName: "Test Worker", amount: 7500, settledAt: "10:00", createdAt: new Date()
    }));
    await assertFails(owner.firestore().doc(`salons/${SALON_ID}/settlements/s1`).update({ amount: 0 }));
    await assertFails(owner.firestore().doc(`salons/${SALON_ID}/settlements/s1`).delete());
  });

  test("Worker can read settlements", async () => {
    await seedSalon();
    await owner.withSecurityRulesDisabled(async (c) => {
      await c.firestore().doc(`salons/${SALON_ID}/settlements/s1`).set({
        workerId: WORKER_ID, workerName: "Test Worker", amount: 7500, settledAt: "10:00", createdAt: new Date()
      });
    });
    await assertSucceeds(worker.firestore().doc(`salons/${SALON_ID}/settlements/s1`).get());
  });

  test("Stranger cannot access any subcollection", async () => {
    await seedSalon();
    await assertFails(stranger.firestore().doc(`salons/${SALON_ID}/workers/${WORKER_ID}`).get());
    await assertFails(stranger.firestore().doc(`salons/${SALON_ID}/services/svc1`).get());
    await assertFails(stranger.firestore().doc(`salons/${SALON_ID}/transactions/tx1`).get());
    await assertFails(stranger.firestore().doc(`salons/${SALON_ID}/expenses/exp1`).get());
    await assertFails(stranger.firestore().doc(`salons/${SALON_ID}/reports/r1`).get());
    await assertFails(stranger.firestore().doc(`salons/${SALON_ID}/settlements/s1`).get());
  });

  test("Language restricted to en or mr", async () => {
    await assertFails(owner.firestore().doc("salons/salon2").set({
      name: "Test", email: "o@t.com", currency: "INR", timezone: "Asia/Kolkata", ownerId: "owner1",
      settings: { theme: "system", language: "hi", workingHours: {}, ownerName: "Owner" },
      createdAt: new Date(), updatedAt: new Date()
    }));
  });

  test("Theme restricted to light, dark, system", async () => {
    await assertFails(owner.firestore().doc("salons/salon3").set({
      name: "Test", email: "o@t.com", currency: "INR", timezone: "Asia/Kolkata", ownerId: "owner1",
      settings: { theme: "invalid", language: "en", workingHours: {}, ownerName: "Owner" },
      createdAt: new Date(), updatedAt: new Date()
    }));
  });

  test("Currency must be INR", async () => {
    await assertFails(owner.firestore().doc("salons/salon4").set({
      name: "Test", email: "o@t.com", currency: "USD", timezone: "Asia/Kolkata", ownerId: "owner1",
      settings: { theme: "system", language: "en", workingHours: {}, ownerName: "Owner" },
      createdAt: new Date(), updatedAt: new Date()
    }));
  });
});