import {Router} from 'express';import * as s from '../services/items.service.js';const r=Router();
r.get('/',async(q,p)=>p.json(await s.list(q.query)));r.get('/:id',async(q,p,n)=>{const d=await s.find(q.params.id);if(!d)return n(Object.assign(Error('Doctor not found.'),{status:404}));p.json(d);});export default r;
