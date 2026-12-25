import {Router} from 'express';import * as c from '../controllers/calculator.controller.js';const r=Router();
r.get('/calculator',c.page);r.post('/calculate',c.html);r.get('/api/calculate',c.api);export default r;
