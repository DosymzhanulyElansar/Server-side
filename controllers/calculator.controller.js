import {calculate} from '../lib/calculator.js';import {validate} from '../lib/validate.js';
export const page=(req,res)=>res.render('calculator',{title:'BMI calculator',values:{},errors:{}});
export function html(req,res){const v=validate(req.body);if(!v.ok)return res.status(400).render('calculator',{title:'BMI calculator',values:req.body,errors:v.errors});res.render('result',{title:'BMI result',result:calculate(v.values),history:[]});}
export function api(req,res){const v=validate(req.query);if(!v.ok)return res.status(400).json({error:'ValidationError',details:v.errors});res.json({input:v.values,result:calculate(v.values)});}
