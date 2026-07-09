#!/usr/bin/env node

import { execSync } from 'node:child_process'

console.log('Building iSite Analytics JavaScript assets...')
execSync('vite build --config vite.config.js.mts', { stdio: 'inherit' })
console.log('JavaScript build complete.')
