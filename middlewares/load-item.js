import {find} from '../services/items.service.js';
export async function loadItem(req,res,next){const item=await find(req.params.id);if(!item)return next(Object.assign(Error('Doctor not found.'),{status:404}));req.item=item;res.locals.item=item;next();}
