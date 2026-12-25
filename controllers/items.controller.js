import * as service from '../services/items.service.js';
export async function index(req,res){res.render('list',{title:'Doctors',doctors:await service.list(req.query),query:req.query,specialties:service.specialties,message:req.query.msg});}
export function newForm(req,res){res.render('form',{title:'Add doctor',item:{},errors:{},action:'/doctors',specialties:service.specialties,days:['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']});}
export function show(req,res){res.render('details',{title:req.item.fullName,item:req.item,message:req.query.msg});}
export function editForm(req,res){res.render('form',{title:'Edit doctor',item:req.item,errors:{},action:'/doctors/'+req.item.id,specialties:service.specialties,days:['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']});}
export async function create(req,res){res.redirect(303,'/doctors/'+(await service.save(req.validated)).id+'?msg=created');}
export async function update(req,res){res.redirect(303,'/doctors/'+(await service.save(req.validated,req.item.id)).id+'?msg=updated');}
export async function destroy(req,res){await service.remove(req.item.id);res.redirect(303,'/doctors?msg=deleted');}
