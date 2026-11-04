import { createBrowserRouter, redirect } from 'react-router';
import AppLayout from '../layouts/AppLayout';
import Login from '../pages/Login';
import Dashboard from '../pages/Dashboard';
import Capture from '../pages/gate/entry/Capture';
import IdentifyVerify from '../pages/gate/entry/IdentifyVerify';
import MaterialWeight from '../pages/gate/entry/MaterialWeight';
import ReviewConfirm from '../pages/gate/entry/ReviewConfirm';
import MatchTransaction from '../pages/gate/exit/MatchTransaction';
import ExitDriver from '../pages/gate/exit/ExitDriver';
import WeightComparison from '../pages/gate/exit/WeightComparison';
import ExitReview from '../pages/gate/exit/ExitReview';
import ExitSuccess from '../pages/gate/exit/ExitSuccess';
import VehiclesList from '../pages/vehicles/VehiclesList';
import VehicleDetails from '../pages/vehicles/VehicleDetails';
import AddVehicle from '../pages/vehicles/AddVehicle';
import DriversList from '../pages/drivers/DriversList';
import DriverDetails from '../pages/drivers/DriverDetails';
import AddDriver from '../pages/drivers/AddDriver';
import Security from '../pages/Security';
import Reports from '../pages/Reports';
import AuditLogs from '../pages/AuditLogs';
import Users from '../pages/Users';
import TransactionDetail from '../pages/TransactionDetail';
import GateCameras from '../pages/GateCameras';

export const router = createBrowserRouter([
  { path: '/login', Component: Login },
  {
    path: '/',
    Component: AppLayout,
    children: [
      { index: true, loader: async () => redirect('/dashboard') },
      { path: 'dashboard', Component: Dashboard },
      { path: 'gate/entry/capture', Component: Capture },
      { path: 'gate/entry/verify', Component: IdentifyVerify },
      { path: 'gate/entry/material', Component: MaterialWeight },
      { path: 'gate/entry/review', Component: ReviewConfirm },
      { path: 'gate/exit/match', Component: MatchTransaction },
      { path: 'gate/exit/driver', Component: ExitDriver },
      { path: 'gate/exit/weight', Component: WeightComparison },
      { path: 'gate/exit/review', Component: ExitReview },
      { path: 'gate/exit/success', Component: ExitSuccess },
      { path: 'vehicles', Component: VehiclesList },
      { path: 'vehicles/add', Component: AddVehicle },
      { path: 'vehicles/:id', Component: VehicleDetails },
      { path: 'drivers', Component: DriversList },
      { path: 'drivers/add', Component: AddDriver },
      { path: 'drivers/:id', Component: DriverDetails },
      { path: 'security', Component: Security },
      { path: 'reports', Component: Reports },
      { path: 'audit', Component: AuditLogs },
      { path: 'users', Component: Users },
      { path: 'transaction/:id', Component: TransactionDetail },
      { path: 'cameras', Component: GateCameras },
    ],
  },
]);
