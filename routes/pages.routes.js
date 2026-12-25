import {Router} from 'express';import {STUDENT} from '../lib/config.js';const r=Router();
r.get('/',(q,p)=>p.render('home',{title:'Clinic appointments',student:STUDENT}));r.get('/about',(q,p)=>p.render('about',{title:'About',student:STUDENT}));export default r;
