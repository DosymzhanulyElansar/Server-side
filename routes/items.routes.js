import {Router} from 'express';import * as s from '../services/items.service.js';import * as c from '../controllers/items.controller.js';import {validate} from '../middlewares/validate.js';
import {loadItem} from '../middlewares/load-item.js';
const schema={fullName:{type:'string',required:true,min:2,max:120},specialty:{type:'enum',required:true,values:s.specialties},experienceYears:{type:'integer',required:true,min:0,max:60},room:{type:'string',required:true,min:1,max:20},workingDays:{type:'array',required:true,values:['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'],min:1,max:7},slotMinutes:{type:'integer',required:true,min:10,max:60}};
const r=Router();r.get('/',c.index);r.get('/new',c.newForm);
r.post('/',validate(schema),c.create);
r.get('/:id/edit',loadItem,c.editForm);r.get('/:id',loadItem,c.show);
r.post('/:id',loadItem,validate(schema),c.update);r.post('/:id/delete',loadItem,c.destroy);export default r;
