# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh


## Shared development deployment

Push to `develop` to build and deploy the admin dashboard on the AgrowTrack
development EC2. The hosted dashboard proxies API requests to the dev backend
on the same instance.

Stop any local Vite process using port 5174, then run
`./scripts/start-dev-dashboard.ps1` in PowerShell with the AWS CLI and Session
Manager plugin available. Leave the tunnel open and visit
`http://localhost:5174`. Pass `-Profile <name>` if you use a profile other than
`bavos`.

Use `npm run dev` for the laptop backend or `npm run dev:ec2` to edit the
dashboard locally against the shared EC2 API through its separate tunnel.
