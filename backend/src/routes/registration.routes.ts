import express from "express";
import { authenticate } from "../middlewares/auth.middleware";
import {
    getAgencies,
    createAgency,
    updateAgency,
    downloadAgencyMasters,
    getComputers,
    createComputer,
    updateComputer,
    getGates,
    createGate,
    updateGate,
    getVehicles,
    createVehicle,
    updateVehicle,
    toggleVehicleStatus,
    getUsers,
    createUser,
    updateUser,
    getUserTypes,
} from "../controllers/registration.controller";

const router = express.Router();

router.get("/agencies", authenticate, getAgencies);
router.post("/agencies", authenticate, createAgency);
router.put("/agencies/:id", authenticate, updateAgency);
router.get("/agencies/:id/masters", authenticate, downloadAgencyMasters);

router.get("/computers", authenticate, getComputers);
router.post("/computers", authenticate, createComputer);
router.put("/computers/:id", authenticate, updateComputer);

router.get("/gates", authenticate, getGates);
router.post("/gates", authenticate, createGate);
router.put("/gates/:id", authenticate, updateGate);

router.get("/vehicles", authenticate, getVehicles);
router.post("/vehicles", authenticate, createVehicle);
router.put("/vehicles/:id", authenticate, updateVehicle);
router.patch("/vehicles/:id/status", authenticate, toggleVehicleStatus);

router.get("/users", authenticate, getUsers);
router.post("/users", authenticate, createUser);
router.put("/users/:id", authenticate, updateUser);

router.get("/user-types", authenticate, getUserTypes);

module.exports = router;
