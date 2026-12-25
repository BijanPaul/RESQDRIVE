// In-memory seed data. Swap for MongoDB/PostgreSQL in production.

export const ISSUES = {
  battery: { label: "Battery Breakdown", rate: { Car: 300, Bike: 150, Truck: 600 } },
  engine: { label: "Engine Overheating", rate: { Car: 400, Bike: 200, Truck: 800 } },
  tyre: { label: "Tyre Puncture", rate: { Car: 250, Bike: 100, Truck: 500 } },
  towing: { label: "Towing", rate: { Car: 1200, Bike: 500, Truck: 3000 } },
  fuel: { label: "Out of Fuel", rate: { Car: 200, Bike: 100, Truck: 400 } },
};

export const NHAI_HELPLINE = "1033";

// Seeded around Asansol / Durgapur, West Bengal (NH-19)
export const mechanics = [
  {
    id: "m1",
    garage: "Maa Tara Auto Garage",
    owner: "Ramesh Das",
    phone: "+919000000001",
    address: "Asansol, West Bengal",
    lat: 23.6889,
    lng: 86.9661,
    verified: true,
    services: ["battery", "engine", "tyre", "fuel"],
    earnings: 1250,
  },
  {
    id: "m2",
    garage: "Highway Rescue Motors",
    owner: "Sk Imran",
    phone: "+919000000002",
    address: "Durgapur, West Bengal",
    lat: 23.5204,
    lng: 87.3119,
    verified: true,
    services: ["battery", "tyre", "towing", "engine"],
    earnings: 3400,
  },
  {
    id: "m3",
    garage: "Bengal Tyre & Battery Point",
    owner: "Prasenjit Roy",
    phone: "+919000000003",
    address: "Dhanbad, Jharkhand",
    lat: 23.7957,
    lng: 86.4304,
    verified: true,
    services: ["battery", "tyre", "fuel"],
    earnings: 820,
  },
  {
    id: "m4",
    garage: "Unverified Roadside Dhaba Garage",
    owner: "Unknown",
    phone: "+919000000004",
    lat: 23.69,
    lng: 86.97,
    verified: false,
    services: ["tyre"],
    earnings: 0,
  },
];

export const requests = []; // service requests